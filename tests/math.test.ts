import { describe, expect, it } from 'vitest';
import { erf, mulberry32, normalCdf, normalInterval, quantileSorted, round } from '../src/core';

describe('erf', () => {
  it.each([
    [0, 0],
    [0.5, 0.5204998778130465],
    [1, 0.8427007929497149],
    [1.5, 0.9661051464753108],
    [2, 0.9953222650189527],
    [3, 0.9999779095030014],
    [-1, -0.8427007929497149],
  ])('erf(%f) = %f', (x, y) => {
    expect(erf(x)).toBeCloseTo(y, 12);
  });
  it('handles infinities and NaN', () => {
    expect(erf(Infinity)).toBe(1);
    expect(erf(-Infinity)).toBe(-1);
    expect(erf(NaN)).toBeNaN();
  });
  it('is odd and monotonic', () => {
    let prev = -1;
    for (let x = -5; x <= 5; x += 0.05) {
      const v = erf(x);
      expect(v).toBeGreaterThanOrEqual(prev - 1e-15);
      expect(erf(-x)).toBeCloseTo(-v, 14);
      prev = v;
    }
  });
});

describe('normalCdf', () => {
  it.each([
    [0, 0.5],
    [1, 0.8413447460685429],
    [-1, 0.15865525393145707],
    [3, 0.9986501019683699],
    [-3, 0.0013498980316301],
    [6, 0.9999999990134123],
  ])('Φ(%f) = %f', (z, p) => {
    expect(normalCdf(z)).toBeCloseTo(p, 12);
  });
  it('keeps precision in far tails', () => {
    // Φ(-10) ≈ 7.6198530241605e-24
    expect(normalCdf(-10) / 7.61985302416052e-24).toBeCloseTo(1, 6);
    expect(normalCdf(10)).toBe(1);
  });
});

describe('normalInterval', () => {
  it('gives the 3 sigma band', () => {
    expect(normalInterval(0, 1, -3, 3)).toBeCloseTo(0.9973002039367398, 12);
  });
  it('handles open limits', () => {
    expect(normalInterval(0, 1, null, null)).toBe(1);
    expect(normalInterval(0, 1, 0, null)).toBeCloseTo(0.5, 12);
    expect(normalInterval(0, 1, null, 0)).toBeCloseTo(0.5, 12);
  });
  it('handles zero spread', () => {
    expect(normalInterval(1, 0, 0, 2)).toBe(1);
    expect(normalInterval(3, 0, 0, 2)).toBe(0);
    expect(normalInterval(-1, 0, 0, null)).toBe(0);
  });
});

describe('mulberry32', () => {
  it('is deterministic per seed', () => {
    const a = mulberry32(42);
    const b = mulberry32(42);
    for (let i = 0; i < 100; i++) expect(a()).toBe(b());
  });
  it('differs between seeds', () => {
    expect(mulberry32(1)()).not.toBe(mulberry32(2)());
  });
  it('is roughly uniform in [0, 1)', () => {
    const r = mulberry32(7);
    const bins = new Array(10).fill(0);
    const n = 100_000;
    for (let i = 0; i < n; i++) {
      const v = r();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
      bins[Math.floor(v * 10)]++;
    }
    // Chi-square with 9 degrees of freedom; 27.9 is the 0.1% critical value.
    const chi = bins.reduce((s, c) => s + (c - n / 10) ** 2 / (n / 10), 0);
    expect(chi).toBeLessThan(27.9);
  });
});

describe('helpers', () => {
  it('rounds without floating noise', () => {
    expect(round(0.1 + 0.2, 6)).toBe(0.3);
    expect(round(-0.0000001, 3)).toBe(0);
    expect(round(Infinity)).toBe(Infinity);
  });
  it('computes quantiles', () => {
    const s = [1, 2, 3, 4, 5];
    expect(quantileSorted(s, 0)).toBe(1);
    expect(quantileSorted(s, 1)).toBe(5);
    expect(quantileSorted(s, 0.5)).toBe(3);
    expect(quantileSorted(s, 0.25)).toBe(2);
    expect(quantileSorted([7], 0.3)).toBe(7);
    expect(quantileSorted([], 0.3)).toBeNaN();
    expect(quantileSorted(s, 2)).toBe(5);
  });
});
