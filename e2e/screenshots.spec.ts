import { test } from '@playwright/test';

// Run with SCREENSHOTS=1 to refresh the images in docs/screenshots used by the README.
test.skip(!process.env.SCREENSHOTS, 'only when refreshing screenshots');

for (const theme of ['paper', 'blueprint'] as const) {
  test(`screenshot ${theme}`, async ({ page, isMobile, browserName }) => {
    test.skip(browserName !== 'chromium' && !isMobile, 'one desktop browser is enough');
    await page.setViewportSize(isMobile ? { width: 412, height: 915 } : { width: 1440, height: 1000 });
    await page.goto('./');
    await page.evaluate((t) => {
      localStorage.clear();
      localStorage.setItem('gapwise:theme', t);
    }, theme);
    await page.reload();
    await page.getByTestId('method-mc').getByText('ppm').first().waitFor({ timeout: 10_000 });
    await page.screenshot({ path: `docs/screenshots/${isMobile ? 'mobile' : 'desktop'}-${theme}.png`, fullPage: !isMobile });
  });
}
