import { readFileSync } from 'node:fs';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/preact';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EXAMPLES, encodeShare, serializeStack } from '../src/core';
import { App, slug } from '../src/ui/App';
import { parseNumber } from '../src/ui/NumberField';

const rows = () => screen.getAllByTestId('dim-row');
const gap = () => screen.getByTestId('nominal-gap').textContent;

beforeEach(() => {
  URL.createObjectURL = vi.fn(() => 'blob:x');
  URL.revokeObjectURL = vi.fn();
});
afterEach(() => vi.restoreAllMocks());

describe('parseNumber and slug', () => {
  it('parses what people type', () => {
    expect(parseNumber('')).toBeNull();
    expect(parseNumber('  ')).toBeNull();
    expect(parseNumber('1,5')).toBe(1.5);
    expect(parseNumber('.2')).toBe(0.2);
    expect(parseNumber('-3')).toBe(-3);
    expect(parseNumber('1e-3')).toBe(0.001);
    expect(parseNumber('abc')).toBeUndefined();
    expect(parseNumber('1.2.3')).toBeUndefined();
    expect(parseNumber('Infinity')).toBeUndefined();
  });
  it('makes file names', () => {
    expect(slug('3D-printed box lid!')).toBe('3d-printed-box-lid');
    expect(slug('***')).toBe('stack');
  });
});

describe('App', () => {
  it('opens the first example and shows all three verdicts', async () => {
    render(<App />);
    expect(screen.getByRole('heading', { name: 'Gapwise' })).toBeInTheDocument();
    expect(rows()).toHaveLength(2);
    expect(gap()).toBe('0.400');
    expect(within(screen.getByTestId('method-wc')).getByText('Fail')).toBeInTheDocument();
    await waitFor(() => expect(within(screen.getByTestId('method-mc')).getByText(/ppm/)).toBeInTheDocument(), { timeout: 4000 });
    expect(screen.getByTestId('suggestions').children.length).toBeGreaterThan(0);
  });

  it('edits numbers, rejects bad input and resets with Escape', async () => {
    const user = userEvent.setup();
    render(<App />);
    const nominal = screen.getByLabelText('Nominal of Lid lip width (mm)');
    await user.clear(nominal);
    await user.type(nominal, '59.5');
    expect(gap()).toBe('0.500');
    await user.clear(nominal);
    await user.type(nominal, 'x');
    expect(nominal).toHaveAttribute('aria-invalid', 'true');
    expect(gap()).toBe('0.500');
    await user.keyboard('{Escape}');
    expect(nominal).toHaveValue('59.5');
    expect(nominal).not.toHaveAttribute('aria-invalid');
    const minus = screen.getByLabelText('Minus tolerance of Lid lip width (mm)');
    await user.clear(minus);
    await user.type(minus, '-1');
    expect(minus).not.toHaveAttribute('aria-invalid');
  });

  it('adds, renames, duplicates, moves, flips and deletes rows', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole('button', { name: /Add dimension/ }));
    expect(rows()).toHaveLength(3);
    const name = screen.getByLabelText('Name of row 3');
    await user.clear(name);
    await user.type(name, 'Gasket');
    expect(screen.getByLabelText('Nominal of Gasket (mm)')).toHaveValue('10');
    expect(gap()).toBe('10.400');
    await user.click(screen.getByRole('button', { name: /Gasket: opens the gap/ }));
    expect(gap()).toBe('-9.600');
    expect(screen.getByRole('button', { name: /Gasket: closes the gap/ })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Duplicate Gasket' }));
    expect(rows()).toHaveLength(4);
    expect(screen.getByLabelText('Name of row 4')).toHaveValue('Gasket (copy)');
    expect(screen.getByRole('button', { name: 'Move Box opening width up' })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'Move Box opening width down' }));
    expect(screen.getByLabelText('Name of row 2')).toHaveValue('Box opening width');
    await user.click(screen.getByRole('button', { name: 'Delete Gasket (copy)' }));
    await user.click(screen.getByRole('button', { name: 'Delete Gasket' }));
    expect(rows()).toHaveLength(2);
    expect(gap()).toBe('0.400');
  });

  it('applies ISO and process presets and changes distribution', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.selectOptions(screen.getByLabelText('Apply a standard tolerance to Box opening width'), 'iso-m');
    expect(screen.getByRole('status')).toHaveTextContent('Box opening width: tolerance set to ±0.300 mm.');
    expect(screen.getByLabelText('Plus tolerance of Box opening width (mm)')).toHaveValue('0.3');
    await user.selectOptions(screen.getByLabelText('Apply a standard tolerance to Lid lip width'), 'proc-cots');
    expect(screen.getByLabelText('Distribution of Lid lip width')).toHaveValue('uniform');
    const nominal = screen.getByLabelText('Nominal of Box opening width (mm)');
    await user.clear(nominal);
    await user.type(nominal, '0.3');
    await user.tab();
    await user.selectOptions(screen.getByLabelText('Apply a standard tolerance to Box opening width'), 'iso-f');
    expect(screen.getByRole('status')).toHaveTextContent('ISO 2768-f gives no tolerance for this size.');
    await user.selectOptions(screen.getByLabelText('Distribution of Box opening width'), 'normal');
    const sigma = screen.getByLabelText('Sigma level of Box opening width');
    await user.clear(sigma);
    await user.type(sigma, '4');
    expect(sigma).toHaveValue('4');
  });

  it('edits the title block, spec and units', async () => {
    const user = userEvent.setup();
    render(<App />);
    const title = screen.getByLabelText('Title');
    await user.clear(title);
    await user.type(title, 'Hinge');
    expect(title).toHaveValue('Hinge');
    const max = screen.getByLabelText(/^Max gap/);
    await user.clear(max);
    await user.tab();
    expect(max).toHaveValue('');
    const min = screen.getByLabelText(/^Min gap/);
    await user.clear(min);
    await user.type(min, '0');
    await user.tab();
    expect(within(screen.getByTestId('method-wc')).getByText('Pass')).toBeInTheDocument();
    await user.click(screen.getByRole('radio', { name: 'in' }));
    expect(screen.getByLabelText('Nominal of Box opening width (in)')).toBeInTheDocument();
    expect(gap()).toBe('0.0157');
  });

  it('shows an error when min gap is above max gap', async () => {
    const user = userEvent.setup();
    render(<App />);
    const min = screen.getByLabelText(/^Min gap/);
    await user.clear(min);
    await user.type(min, '5');
    expect(screen.getByRole('alert')).toBeInTheDocument();
  });

  it('switches examples, starts new and cycles the theme', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.selectOptions(screen.getByLabelText('Open an example'), 'shaft');
    expect(rows()).toHaveLength(4);
    expect(screen.getByRole('status')).toHaveTextContent('Opened the example');
    await user.click(screen.getByRole('button', { name: 'New' }));
    expect(screen.getByLabelText('Title')).toHaveValue('Untitled stack');
    const theme = screen.getByRole('button', { name: /Theme: auto/ });
    await user.click(theme);
    expect(document.documentElement).toHaveAttribute('data-theme', 'paper');
    await user.click(screen.getByRole('button', { name: /Theme: paper/ }));
    expect(document.documentElement).toHaveAttribute('data-theme', 'blueprint');
    await user.click(screen.getByRole('button', { name: /Theme: blueprint/ }));
    expect(document.documentElement).not.toHaveAttribute('data-theme');
  });

  it('copies a share link, or offers it when the clipboard is blocked', async () => {
    const user = userEvent.setup();
    const write = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: write }, configurable: true });
    render(<App />);
    await user.click(screen.getByRole('button', { name: 'Copy link' }));
    expect(write.mock.calls[0][0]).toMatch(/#s=/);
    expect(screen.getByRole('status')).toHaveTextContent('Link copied');
    write.mockRejectedValue(new Error('denied'));
    const prompt = vi.spyOn(window, 'prompt').mockReturnValue(null);
    await user.click(screen.getByRole('button', { name: 'Copy link' }));
    await waitFor(() => expect(prompt).toHaveBeenCalled());
  });

  it('opens a shared link and reports a damaged one', () => {
    history.replaceState(null, '', `/#${encodeShare(EXAMPLES[2].stack)}`);
    render(<App />);
    expect(screen.getByLabelText('Title')).toHaveValue(EXAMPLES[2].stack.name);
    expect(screen.getByRole('status')).toHaveTextContent('Opened the shared stack');
    expect(location.hash).toBe('');
    cleanup2();
    history.replaceState(null, '', '/#s=garbage!!');
    render(<App />);
    expect(screen.getByRole('status')).toHaveTextContent('Could not open the shared link');
  });

  it('opens files, refuses bad or huge ones, and handles drag and drop', async () => {
    render(<App />);
    const input = screen.getByLabelText('Open a stack file or an Onshape inspection table CSV') as HTMLInputElement;
    const good = new File([serializeStack(EXAMPLES[1].stack)], 'shaft.stack.json', { type: 'application/json' });
    fireEvent.change(input, { target: { files: [good] } });
    await waitFor(() => expect(rows()).toHaveLength(4));
    expect(screen.getByRole('status')).toHaveTextContent('from shaft.stack.json');
    const bad = new File(['{"units":"cm"}'], 'bad.json');
    fireEvent.change(input, { target: { files: [bad] } });
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('bad.json is not a Gapwise stack'));
    const notJson = new File(['nope'], 'x.json');
    fireEvent.change(input, { target: { files: [notJson] } });
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('x.json is not a Gapwise stack'));
    const huge = new File(['x'], 'huge.json');
    Object.defineProperty(huge, 'size', { value: 3_000_000 });
    fireEvent.change(input, { target: { files: [huge] } });
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('too large'));

    const sheet = document.querySelector('.sheet')!;
    fireEvent.dragOver(sheet, { dataTransfer: { types: ['Files'], files: [] } });
    expect(sheet).toHaveClass('dragging');
    fireEvent.dragLeave(sheet);
    expect(sheet).not.toHaveClass('dragging');
    const lid = new File([serializeStack(EXAMPLES[0].stack)], 'lid.json');
    fireEvent.drop(sheet, { dataTransfer: { types: ['Files'], files: [lid] } });
    await waitFor(() => expect(rows()).toHaveLength(2));
  });

  it('imports picked dimensions from an Onshape inspection CSV', async () => {
    const user = userEvent.setup();
    render(<App />);
    const input = screen.getByLabelText('Open a stack file or an Onshape inspection table CSV') as HTMLInputElement;
    const csv = readFileSync('tests/fixtures/onshape-inspection.csv', 'utf8');
    fireEvent.change(input, { target: { files: [new File([csv], 'housing.csv')] } });
    const panel = await screen.findByRole('region', { name: 'Pick dimensions from housing.csv' });
    expect(within(panel).getAllByTestId('import-row')).toHaveLength(4);
    expect(panel).toHaveTextContent('2 angle or geometric rows were left out');
    expect(within(panel).getByLabelText('Add #6 Distance 27.8')).not.toBeChecked();
    await user.click(within(panel).getByLabelText('Add #3 Diameter 8'));
    await user.click(within(panel).getByRole('button', { name: /#2 Distance 12: opens the gap/ }));
    await user.click(within(panel).getByRole('button', { name: 'Add 2 dimensions' }));
    expect(screen.queryByRole('region', { name: /Pick dimensions/ })).toBeNull();
    expect(rows()).toHaveLength(4);
    expect(screen.getByRole('status')).toHaveTextContent('Added 2 dimensions from housing.csv');
    expect(screen.getByLabelText('Name of row 4')).toHaveValue('#2 Distance 12');

    fireEvent.change(input, { target: { files: [new File([csv], 'again.csv')] } });
    await user.click(await screen.findByRole('button', { name: 'Cancel' }));
    expect(rows()).toHaveLength(4);
    fireEvent.change(input, { target: { files: [new File(['a,b'], 'bad.csv')] } });
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('bad.csv: No "Nominal value" column'));
    fireEvent.change(input, { target: { files: [new File(['Type,Nominal value\nAngle,90'], 'angles.csv')] } });
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('angles.csv has no length dimensions'));
  });

  it('downloads the stack and report, and prints', async () => {
    const user = userEvent.setup();
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    const print = vi.spyOn(window, 'print').mockImplementation(() => {});
    render(<App />);
    await user.click(screen.getByRole('button', { name: 'Save file' }));
    await user.click(screen.getByRole('button', { name: 'Report' }));
    await user.click(screen.getByRole('button', { name: 'Print' }));
    expect(click).toHaveBeenCalledTimes(2);
    expect(print).toHaveBeenCalled();
  });

  it('keeps a library of stacks in this browser', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole('button', { name: 'Save here' }));
    expect(screen.getByRole('status')).toHaveTextContent('Saved "3D-printed box lid"');
    await user.click(screen.getByRole('button', { name: 'New' }));
    await user.click(screen.getByRole('button', { name: '3D-printed box lid' }));
    expect(rows()).toHaveLength(2);
    await user.click(screen.getByRole('button', { name: 'Remove 3D-printed box lid from my stacks' }));
    expect(screen.getByText(/Stacks you save stay in this browser/)).toBeInTheDocument();
  });

  it('restores the last stack after a reload and dismisses notices', async () => {
    const user = userEvent.setup();
    const { unmount } = render(<App />);
    await user.selectOptions(screen.getByLabelText('Open an example'), 'pcb');
    await user.click(screen.getByRole('button', { name: 'Dismiss message' }));
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
    unmount();
    render(<App />);
    expect(screen.getByLabelText('Title')).toHaveValue(EXAMPLES[2].stack.name);
  });

  it('clears notices after a few seconds and handles an empty chain', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Save here' }));
    expect(screen.getByRole('status')).not.toBeEmptyDOMElement();
    await act(async () => {
      vi.advanceTimersByTime(6500);
    });
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
    for (const r of [...rows()]) fireEvent.click(within(r).getByRole('button', { name: /^Delete/ }));
    expect(screen.queryAllByTestId('dim-row')).toHaveLength(0);
    vi.useRealTimers();
  });
});

describe('share links in an open tab', () => {
  it('opens a link pasted into a tab that already shows Gapwise', async () => {
    render(<App />);
    history.replaceState(null, '', `/#${encodeShare(EXAMPLES[1].stack)}`);
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    await waitFor(() => expect(rows()).toHaveLength(4));
    expect(location.hash).toBe('');
    history.replaceState(null, '', '/#s=garbage!!');
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Could not open the shared link'));
    expect(rows()).toHaveLength(4);
    history.replaceState(null, '', '/#about');
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    expect(location.hash).toBe('#about');
  });
  it('saves when the page is hidden', () => {
    render(<App />);
    localStorage.clear();
    window.dispatchEvent(new Event('pagehide'));
    expect(localStorage.getItem('gapwise:current')).toContain('3D-printed box lid');
  });
});

function cleanup2() {
  document.body.innerHTML = '';
}

describe('title block extras', () => {
  it('edits description, target Cpk, runs and seed', async () => {
    const user = userEvent.setup();
    render(<App />);
    const desc = screen.getByLabelText('Description');
    await user.clear(desc);
    await user.type(desc, 'Lid must close by hand');
    expect(desc).toHaveValue('Lid must close by hand');
    const cpk = screen.getByLabelText(/^Target Cpk/);
    await user.clear(cpk);
    await user.type(cpk, '1');
    await user.tab();
    const runs = screen.getByLabelText(/^MC runs/);
    await user.clear(runs);
    await user.type(runs, '5000');
    await user.tab();
    expect(runs).toHaveValue('5000');
    const seed = screen.getByLabelText(/^Seed/);
    await user.clear(seed);
    await user.type(seed, '42');
    await user.tab();
    expect(seed).toHaveValue('42');
    await waitFor(() => expect(within(screen.getByTestId('method-mc')).getByText(/5,000|5000/)).toBeInTheDocument(), { timeout: 4000 });
  });
});
