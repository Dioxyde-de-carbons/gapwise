import { describe, expect, it } from 'vitest';
import { iso2768, PROCESS_PRESETS } from '../src/core';

describe('ISO 2768-1', () => {
  it.each([
    [0.5, 'm', 0.1],
    [3, 'm', 0.1],
    [3.01, 'm', 0.1],
    [6, 'f', 0.05],
    [6.5, 'f', 0.1],
    [30, 'c', 0.5],
    [30.1, 'c', 0.8],
    [120, 'm', 0.3],
    [400, 'm', 0.5],
    [1000, 'c', 2],
    [2000, 'v', 6],
    [4000, 'v', 8],
    [3, 'v', null],
    [3000, 'f', null],
    [0.4, 'm', null],
    [4001, 'm', null],
    [-50, 'm', 0.3],
  ] as const)('%f mm in class %s gives %s', (size, cls, tol) => {
    expect(iso2768(size, cls)).toBe(tol);
  });
  it('rejects NaN', () => {
    expect(iso2768(NaN, 'm')).toBeNull();
  });
  it('offers process presets with positive tolerances', () => {
    expect(PROCESS_PRESETS.length).toBeGreaterThan(5);
    for (const p of PROCESS_PRESETS) expect(p.tolerance).toBeGreaterThan(0);
    expect(new Set(PROCESS_PRESETS.map((p) => p.id)).size).toBe(PROCESS_PRESETS.length);
  });
});
