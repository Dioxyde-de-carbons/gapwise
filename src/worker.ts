import { monteCarlo, type Stack } from './core';

self.onmessage = (e: MessageEvent<{ id: number; stack: Stack }>) => {
  const { id, stack } = e.data;
  try {
    (self as unknown as Worker).postMessage({ id, result: monteCarlo(stack) });
  } catch (err) {
    (self as unknown as Worker).postMessage({ id, error: (err as Error).message });
  }
};
