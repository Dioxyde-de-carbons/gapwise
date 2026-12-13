import { render, screen, waitFor } from '@testing-library/preact';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { EXAMPLES, monteCarlo, newStack, type Stack } from '../src/core';
import { useMonteCarlo } from '../src/useMonteCarlo';

function Probe({ stack }: { stack: Stack }) {
  const s = useMonteCarlo(stack, 5);
  return <p data-testid="out">{s.running ? 'running' : s.error ? `error:${s.error}` : s.result ? `ppm:${s.result.ppm}` : 'none'}</p>;
}

class FakeWorker {
  static all: FakeWorker[] = [];
  onmessage: ((e: MessageEvent) => void) | null = null;
  terminated = false;
  constructor() {
    FakeWorker.all.push(this);
  }
  postMessage(msg: { id: number; stack: Stack }) {
    setTimeout(() => {
      this.onmessage?.({ data: { id: msg.id - 1 } } as MessageEvent); // stale reply is ignored
      this.onmessage?.({ data: { id: msg.id, result: monteCarlo(msg.stack) } } as MessageEvent);
    }, 1);
  }
  terminate() {
    this.terminated = true;
  }
}

afterEach(() => vi.unstubAllGlobals());

describe('useMonteCarlo', () => {
  it('uses a worker when there is one', async () => {
    vi.stubGlobal('Worker', FakeWorker);
    const { unmount } = render(<Probe stack={{ ...EXAMPLES[1].stack, monteCarlo: { samples: 2000, seed: 1 } }} />);
    await waitFor(() => expect(screen.getByTestId('out').textContent).toMatch(/^ppm:/));
    unmount();
    expect(FakeWorker.all.length).toBeGreaterThan(0);
    await waitFor(() => expect(FakeWorker.all.every((w) => w.terminated)).toBe(true));
  });
  it('falls back to the main thread when a worker cannot start', async () => {
    vi.stubGlobal(
      'Worker',
      class {
        constructor() {
          throw new Error('blocked');
        }
      },
    );
    render(<Probe stack={{ ...EXAMPLES[1].stack, monteCarlo: { samples: 2000, seed: 1 } }} />);
    await waitFor(() => expect(screen.getByTestId('out').textContent).toMatch(/^ppm:/));
  });
  it('shows nothing for an empty chain and reports errors', async () => {
    const { rerender } = render(<Probe stack={newStack()} />);
    expect(screen.getByTestId('out').textContent).toBe('none');
    rerender(<Probe stack={{ ...EXAMPLES[1].stack, dimensions: { length: 1 } as unknown as Stack['dimensions'] }} />);
    await waitFor(() => expect(screen.getByTestId('out').textContent).toMatch(/^error:/));
  });
});
