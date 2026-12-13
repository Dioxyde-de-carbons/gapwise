import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const gap = (page: import('@playwright/test').Page) => page.getByTestId('nominal-gap');

test.beforeEach(async ({ page }) => {
  await page.goto('./');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
});

test('loads the example and runs all three methods', async ({ page }) => {
  await expect(page.getByRole('heading', { name: 'Gapwise' })).toBeVisible();
  await expect(gap(page)).toHaveText('0.400');
  await expect(page.getByTestId('method-wc')).toContainText('Fail');
  await expect(page.getByTestId('method-mc')).toContainText('ppm', { timeout: 10_000 });
  await expect(page.locator('.results svg rect').first()).toBeAttached();
});

test('editing a dimension updates every result', async ({ page }) => {
  const nominal = page.getByLabel('Nominal of Lid lip width (mm)');
  await nominal.fill('59.5');
  await expect(gap(page)).toHaveText('0.500');
  await page.getByLabel('Plus tolerance of Box opening width (mm)').fill('0.1');
  await page.getByLabel('Minus tolerance of Box opening width (mm)').fill('0.1');
  await page.getByLabel('Plus tolerance of Lid lip width (mm)').fill('0.1');
  await page.getByLabel('Minus tolerance of Lid lip width (mm)').fill('0.1');
  await expect(page.getByTestId('method-wc')).toContainText('Pass');
});

test('switching examples and adding rows', async ({ page }) => {
  await page.getByLabel('Open an example').selectOption('shaft');
  await expect(page.getByTestId('dim-row')).toHaveCount(4);
  await page.getByRole('button', { name: /Add dimension/ }).click();
  await expect(page.getByTestId('dim-row')).toHaveCount(5);
});

test('a share link opens the same stack in a fresh browser', async ({ page, context, browserName }) => {
  test.skip(browserName !== 'chromium', 'clipboard permission is Chromium only');
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.getByLabel('Open an example').selectOption('pcb');
  await page.getByLabel('Title', { exact: true }).fill('Shared PCB check');
  await page.getByRole('button', { name: 'Copy link' }).click();
  await expect(page.getByRole('status')).toContainText('Link copied');
  const url = await page.evaluate(() => navigator.clipboard.readText());
  expect(url).toContain('#s=');
  const other = await context.browser()!.newPage();
  await other.goto(url);
  await expect(other.getByLabel('Title', { exact: true })).toHaveValue('Shared PCB check');
  await expect(other.getByTestId('dim-row')).toHaveCount(3);
});

test('saves a stack file that opens again', async ({ page }, info) => {
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Save file' }).click();
  const file = await download;
  expect(file.suggestedFilename()).toBe('3d-printed-box-lid.stack.json');
  const path = info.outputPath('saved.stack.json');
  await file.saveAs(path);
  await page.getByRole('button', { name: 'New' }).click();
  await expect(page.getByTestId('dim-row')).toHaveCount(0);
  await page.getByLabel('Open a stack file or an Onshape inspection table CSV').setInputFiles(path);
  await expect(page.getByTestId('dim-row')).toHaveCount(2);
});

test('imports dimensions from an Onshape inspection CSV', async ({ page }) => {
  await page.getByLabel('Open a stack file or an Onshape inspection table CSV').setInputFiles('tests/fixtures/onshape-inspection.csv');
  const panel = page.getByRole('region', { name: 'Pick dimensions from onshape-inspection.csv' });
  await expect(panel.getByTestId('import-row')).toHaveCount(4);
  const results = await new AxeBuilder({ page }).include('.import').analyze();
  expect(results.violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
  await panel.getByRole('button', { name: 'Add 3 dimensions' }).click();
  await expect(page.getByTestId('dim-row')).toHaveCount(5);
});

test('keeps working after a reload and remembers the last stack', async ({ page }) => {
  await page.getByLabel('Title', { exact: true }).fill('Remember me');
  await page.reload();
  await expect(page.getByLabel('Title', { exact: true })).toHaveValue('Remember me');
});

test('works offline after the first visit', async ({ page, context, browserName }) => {
  test.skip(browserName !== 'chromium', 'service worker offline check runs in Chromium');
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Gapwise' })).toBeVisible();
  await expect(gap(page)).toHaveText('0.400');
  await context.setOffline(false);
});

test('can be used with the keyboard alone', async ({ page, isMobile }) => {
  test.skip(isMobile, 'no keyboard on mobile');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Skip to the tolerance chain' })).toBeFocused();
  const dir = page.getByRole('button', { name: /Lid lip width: closes the gap/ });
  await dir.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: /Lid lip width: opens the gap/ })).toBeVisible();
  await expect(gap(page)).toHaveText('119.600');
});

for (const theme of ['paper', 'blueprint'] as const) {
  test(`has no accessibility violations (${theme})`, async ({ page }) => {
    await page.evaluate((t) => localStorage.setItem('gapwise:theme', t), theme);
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
    await expect(page.getByTestId('method-mc')).toContainText('ppm', { timeout: 10_000 });
    const results = await new AxeBuilder({ page }).analyze();
    expect(results.violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
  });
}

test('shows the chain as cards on a phone', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'phone layout only');
  const row = page.getByTestId('dim-row').first();
  const box = await row.boundingBox();
  expect(box!.width).toBeLessThan(450);
  const vw = page.viewportSize()!.width;
  const docWidth = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(docWidth).toBeLessThanOrEqual(vw + 1);
});

test('runs 200,000 Monte Carlo samples quickly', async ({ page }) => {
  await page.getByLabel(/^MC runs/).fill('200000');
  const start = Date.now();
  await expect(page.getByTestId('method-mc')).toContainText('200,000', { timeout: 10_000 });
  expect(Date.now() - start).toBeLessThan(5000);
});

test('a damaged share link shows a message, not a crash', async ({ page }) => {
  await page.goto('./#s=broken!!');
  await expect(page.getByRole('status')).toContainText('Could not open the shared link');
  await expect(page.getByTestId('dim-row')).toHaveCount(2);
});
