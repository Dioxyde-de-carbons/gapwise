import { describe, expect, it } from 'vitest';
import { analyze, band, dimensionSd, monteCarlo, MAX_SAMPLES, normalInterval } from '../src/core';
import { dim, stackOf } from './helpers';

describe('band and dimensionSd', () => {
  it('centres asymmetric tolerances', () => {
    expect(band(dim({ nominal: 12, plus: 0, minus: 0.12 }))).toEqual({ mid: 11.94, half: 0.06 });
  });
  it('derives standard deviation per distribution', () => {
    expect(dimensionSd(dim({ plus: 0.3, minus: 0.3, distribution: 'normal', sigma: 3 }))).toBeCloseTo(0.1, 12);
    expect(dimensionSd(dim({ plus: 0.3, minus: 0.3, distribution: 'normal', sigma: 6 }))).toBeCloseTo(0.05, 12);
    expect(dimensionSd(dim({ plus: 0.3, minus: 0.3, distribution: 'uniform' }))).toBeCloseTo(0.3 / Math.sqrt(3), 12);
    expect(dimensionSd(dim({ plus: 0.3, minus: 0.3, distribution: 'triangular' }))).toBeCloseTo(0.3 / Math.sqrt(6), 12);
    expect(dimensionSd(dim({ plus: 0, minus: 0 }))).toBe(0);
    expect(dimensionSd(dim({ plus: 0.3, minus: 0.3, sigma: 0 }))).toBeCloseTo(0.1, 12);
  });
});

describe('analyze', () => {
  // Textbook check: four parts, ±0.1 each, normal 3σ. RSS = 0.1·√4 = 0.2, worst case = 0.4.
  const s = stackOf(
    [
      { nominal: 50, direction: 1 },
      { nominal: 20, direction: -1 },
      { nominal: 15, direction: -1 },
      { nominal: 14, direction: -1 },
    ],
    { spec: { lower: 0.5, upper: 1.5 } },
  );
  const a = analyze(s);
  it('sums the nominal gap with directions', () => {
    expect(a.nominalGap).toBeCloseTo(1, 12);
  });
  it('matches the classic worst case and RSS results', () => {
    expect(a.worstCase.min).toBeCloseTo(0.6, 12);
    expect(a.worstCase.max).toBeCloseTo(1.4, 12);
    expect(a.rss.min).toBeCloseTo(0.8, 12);
    expect(a.rss.max).toBeCloseTo(1.2, 12);
    expect(a.worstCase.pass).toBe(true);
  });
  it('computes Cp and Cpk', () => {
    expect(a.sd).toBeCloseTo(0.2 / 3, 12);
    expect(a.rss.cp).toBeCloseTo(1 / (6 * (0.2 / 3)), 9);
    expect(a.rss.cpk).toBeCloseTo(0.5 / (3 * (0.2 / 3)), 9);
    expect(a.rss.pass).toBe(true);
  });
  it('splits variance into contributions that sum to one', () => {
    const total = a.dims.reduce((x, d) => x + d.contribution, 0);
    expect(total).toBeCloseTo(1, 12);
    for (const d of a.dims) expect(d.contribution).toBeCloseTo(0.25, 12);
  });
  it('fails worst case when a limit is crossed', () => {
    const b = analyze({ ...s, spec: { lower: 0.7, upper: 1.5 } });
    expect(b.worstCase.pass).toBe(false);
    expect(b.worstCase.yield).toBeCloseTo(b.rss.yield, 12);
  });
  it('fails RSS below the target Cpk', () => {
    const b = analyze({ ...s, targetCpk: 3 });
    expect(b.rss.pass).toBe(false);
  });
  it('handles one-sided limits', () => {
    const b = analyze({ ...s, spec: { lower: 0.8, upper: null } });
    expect(b.rss.cp).toBeNull();
    expect(b.rss.cpk).toBeCloseTo(0.2 / (3 * (0.2 / 3)), 9);
    const c = analyze({ ...s, spec: { lower: null, upper: 1.1 } });
    expect(c.rss.cpk).toBeCloseTo(0.1 / 0.2, 9);
    expect(c.rss.yield).toBeCloseTo(normalInterval(1, 0.2 / 3, null, 1.1), 12);
  });
  it('handles no limits and an empty stack', () => {
    const b = analyze({ ...s, spec: { lower: null, upper: null } });
    expect(b.rss.cpk).toBeNull();
    expect(b.rss.pass).toBe(true);
    const e = analyze(stackOf([]));
    expect(e).toMatchObject({ nominalGap: 0, mean: 0, sd: 0 });
    expect(e.rss.cpk).toBeNull();
  });
  it('shifts the mean for asymmetric tolerances', () => {
    const b = analyze(stackOf([{ nominal: 10, plus: 0.2, minus: 0 }]));
    expect(b.nominalGap).toBe(10);
    expect(b.mean).toBeCloseTo(10.1, 12);
  });
  it('handles zero tolerance', () => {
    const b = analyze(stackOf([{ nominal: 5, plus: 0, minus: 0 }], { spec: { lower: 4, upper: 6 } }));
    expect(b.sd).toBe(0);
    expect(b.rss.cpk).toBeNull();
    expect(b.rss.pass).toBe(true);
    expect(b.rss.yield).toBe(1);
    expect(b.dims[0].contribution).toBe(0);
    const c = analyze(stackOf([{ nominal: 7, plus: 0, minus: 0 }], { spec: { lower: 4, upper: 6 } }));
    expect(c.rss.pass).toBe(false);
  });
});

describe('monteCarlo', () => {
  const base = stackOf(
    [
      { nominal: 30, plus: 0.15, minus: 0.15, direction: 1 },
      { nominal: 29.5, plus: 0.15, minus: 0.15, direction: -1 },
    ],
    { spec: { lower: 0.2, upper: 0.8 }, monteCarlo: { samples: 200_000, seed: 3 } },
  );

  it('is reproducible for a seed and differs across seeds', () => {
    const a = monteCarlo(base);
    const b = monteCarlo(base);
    expect(a.mean).toBe(b.mean);
    expect(a.histogram.counts).toEqual(b.histogram.counts);
    const c = monteCarlo({ ...base, monteCarlo: { samples: 200_000, seed: 4 } });
    expect(c.mean).not.toBe(a.mean);
  });

  it.each(['normal', 'uniform', 'triangular'] as const)('agrees with the analytic mean and sd for %s parts', (distribution) => {
    const s = { ...base, dimensions: base.dimensions.map((d) => ({ ...d, distribution })) };
    const mc = monteCarlo(s);
    const a = analyze(s);
    expect(mc.mean).toBeCloseTo(a.mean, 3);
    expect(mc.sd / a.sd).toBeGreaterThan(0.99);
    expect(mc.sd / a.sd).toBeLessThan(1.01);
  });

  it('matches the analytic reject rate for normal parts', () => {
    const s = { ...base, spec: { lower: 0.35, upper: 0.65 } };
    const mc = monteCarlo(s);
    const a = analyze(s);
    expect(1 - mc.yield).toBeCloseTo(1 - a.rss.yield, 2);
    expect(mc.below + mc.above).toBe(Math.round((1 - mc.yield) * mc.samples));
  });

  it('stays inside worst case for bounded distributions', () => {
    for (const distribution of ['uniform', 'triangular'] as const) {
      const s = { ...base, dimensions: base.dimensions.map((d) => ({ ...d, distribution })) };
      const mc = monteCarlo(s);
      const a = analyze(s);
      expect(mc.min).toBeGreaterThanOrEqual(a.worstCase.min - 1e-12);
      expect(mc.max).toBeLessThanOrEqual(a.worstCase.max + 1e-12);
    }
  });

  it('builds a histogram that counts every sample', () => {
    const mc = monteCarlo(base, 25);
    expect(mc.histogram.counts).toHaveLength(25);
    expect(mc.histogram.counts.reduce((x, y) => x + y, 0)).toBe(mc.samples);
    expect(mc.percentiles.p001).toBeLessThan(mc.percentiles.p50);
    expect(mc.percentiles.p50).toBeLessThan(mc.percentiles.p999);
    expect(mc.percentiles.p01).toBeLessThan(mc.percentiles.p99);
  });

  it('clamps the sample count', () => {
    expect(monteCarlo({ ...base, monteCarlo: { samples: 0, seed: 1 } }).samples).toBe(1);
    expect(monteCarlo({ ...base, monteCarlo: { samples: -5, seed: 1 } }).samples).toBe(1);
    expect(MAX_SAMPLES).toBe(2_000_000);
  });

  it('handles a stack with no spread', () => {
    const s = stackOf([{ nominal: 2, plus: 0, minus: 0 }], { spec: { lower: 1, upper: 3 }, monteCarlo: { samples: 500, seed: 1 } });
    const mc = monteCarlo(s, 10);
    expect(mc.sd).toBe(0);
    expect(mc.min).toBe(2);
    expect(mc.cpk).toBeNull();
    expect(mc.pass).toBe(true);
    expect(mc.histogram.counts.reduce((x, y) => x + y, 0)).toBe(500);
    const bad = monteCarlo({ ...s, spec: { lower: 3, upper: 4 } }, 10);
    expect(bad.pass).toBe(false);
    expect(bad.ppm).toBe(1e6);
  });

  it('reports Cpk with one-sided limits and passes with none', () => {
    const one = monteCarlo({ ...base, spec: { lower: 0.2, upper: null } });
    expect(one.cpk).toBeGreaterThan(1);
    const none = monteCarlo({ ...base, spec: { lower: null, upper: null } });
    expect(none.cpk).toBeNull();
    expect(none.pass).toBe(true);
    const up = monteCarlo({ ...base, spec: { lower: null, upper: 0.55 } });
    expect(up.above).toBeGreaterThan(0);
    expect(up.below).toBe(0);
  });

  it('runs a million samples quickly', () => {
    const s = stackOf(
      Array.from({ length: 10 }, (_, i) => ({ nominal: 10, direction: (i % 2 ? -1 : 1) as 1 | -1 })),
      { monteCarlo: { samples: 1_000_000, seed: 9 } },
    );
    const t = performance.now();
    monteCarlo(s);
    expect(performance.now() - t).toBeLessThan(4000);
  });
});
