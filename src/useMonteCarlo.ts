import { useEffect, useRef, useState } from 'preact/hooks';
import { monteCarlo, type MonteCarloResult, type Stack } from './core';

type McState = { result: MonteCarloResult | null; running: boolean; error: string | null };

/** Run the Monte Carlo simulation off the main thread when possible, debounced while typing. */
export function useMonteCarlo(stack: Stack, delay = 180): McState {
  const [state, setState] = useState<McState>({ result: null, running: false, error: null });
  const workerRef = useRef<Worker | null>(null);
  const seq = useRef(0);

  useEffect(() => {
    if (typeof Worker === 'undefined') return;
    try {
      const w = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
      w.onmessage = (e: MessageEvent<{ id: number; result?: MonteCarloResult; error?: string }>) => {
        if (e.data.id !== seq.current) return;
        setState({ result: e.data.result ?? null, running: false, error: e.data.error ?? null });
      };
      workerRef.current = w;
      return () => w.terminate();
    } catch {
      workerRef.current = null;
    }
  }, []);

  useEffect(() => {
    const id = ++seq.current;
    if (stack.dimensions.length === 0) {
      setState({ result: null, running: false, error: null });
      return;
    }
    setState((s) => ({ ...s, running: true }));
    const t = setTimeout(() => {
      const w = workerRef.current;
      if (w) {
        w.postMessage({ id, stack });
        return;
      }
      try {
        const result = monteCarlo(stack);
        if (id === seq.current) setState({ result, running: false, error: null });
      } catch (err) {
        if (id === seq.current) setState({ result: null, running: false, error: (err as Error).message });
      }
    }, delay);
    return () => clearTimeout(t);
  }, [stack, delay]);

  return state;
}
