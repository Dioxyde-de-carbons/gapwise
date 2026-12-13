import type { Analysis, Dimension, DimensionStats, MonteCarloResult, Stack } from './types';
import { mulberry32, normalInterval, quantileSorted } from './math';

/** Centre and half width of a dimension's tolerance band. */
export function band(d: Dimension): { mid: number; half: number } {
  return { mid: d.nominal + (d.plus - d.minus) / 2, half: (d.plus + d.minus) / 2 };
}

/** Standard deviation implied by a dimension's tolerance and distribution. */
export function dimensionSd(d: Dimension): number {
  const { half } = band(d);
  if (half <= 0) return 0;
  switch (d.distribution) {
    case 'uniform':
      return half / Math.sqrt(3);
    case 'triangular':
      return half / Math.sqrt(6);
    case 'normal':
    default:
      return half / (d.sigma > 0 ? d.sigma : 3);
  }
}

function capability(mean: number, sd: number, lower: number | null, upper: number | null) {
  if (sd <= 0) return { cp: null, cpk: null };
  const cp = lower !== null && upper !== null ? (upper - lower) / (6 * sd) : null;
  const sides: number[] = [];
  if (upper !== null) sides.push((upper - mean) / (3 * sd));
  if (lower !== null) sides.push((mean - lower) / (3 * sd));
  const cpk = sides.length ? Math.min(...sides) : null;
  return { cp, cpk };
}

function inSpec(value: number, lower: number | null, upper: number | null): boolean {
  return (lower === null || value >= lower - 1e-12) && (upper === null || value <= upper + 1e-12);
}

/** Worst case and statistical (RSS) analysis of a one-dimensional stack. */
export function analyze(stack: Stack): Analysis {
  const { lower, upper } = stack.spec;
  let nominalGap = 0;
  let mean = 0;
  let sumHalf = 0;
  let variance = 0;
  const partial: Omit<DimensionStats, 'contribution'>[] = [];
  for (const d of stack.dimensions) {
    const { mid, half } = band(d);
    const sd = dimensionSd(d);
    nominalGap += d.direction * d.nominal;
    mean += d.direction * mid;
    sumHalf += Math.abs(half);
    variance += sd * sd;
    partial.push({ id: d.id, name: d.name, direction: d.direction, mid, half, sd });
  }
  const sd = Math.sqrt(variance);
  const dims: DimensionStats[] = partial.map((p) => ({
    ...p,
    contribution: variance > 0 ? (p.sd * p.sd) / variance : 0,
  }));

  const wcMin = mean - sumHalf;
  const wcMax = mean + sumHalf;
  const wcPass = inSpec(wcMin, lower, upper) && inSpec(wcMax, lower, upper);

  const rssMin = mean - 3 * sd;
  const rssMax = mean + 3 * sd;
  const rssYield = normalInterval(mean, sd, lower, upper);
  const { cp, cpk } = capability(mean, sd, lower, upper);
  const target = stack.targetCpk ?? 1.33;
  const rssPass = cpk === null ? inSpec(mean, lower, upper) : cpk >= target - 1e-9;

  return {
    nominalGap,
    mean,
    sd,
    worstCase: { mean, min: wcMin, max: wcMax, yield: wcPass ? 1 : rssYield, pass: wcPass },
    rss: { mean, min: rssMin, max: rssMax, yield: rssYield, pass: rssPass, cp, cpk },
    dims,
  };
}

function sampler(d: Dimension, rand: () => number): () => number {
  const { mid, half } = band(d);
  if (half <= 0) return () => mid;
  switch (d.distribution) {
    case 'uniform':
      return () => mid + half * (2 * rand() - 1);
    case 'triangular':
      return () => mid + half * (rand() - rand());
    case 'normal':
    default: {
      const sd = dimensionSd(d);
      let spare: number | null = null;
      return () => {
        if (spare !== null) {
          const s = spare;
          spare = null;
          return mid + sd * s;
        }
        // Box-Muller; 1 - rand() keeps the log argument above zero.
        const u = 1 - rand();
        const v = rand();
        const r = Math.sqrt(-2 * Math.log(u));
        spare = r * Math.sin(2 * Math.PI * v);
        return mid + sd * r * Math.cos(2 * Math.PI * v);
      };
    }
  }
}

export const MAX_SAMPLES = 2_000_000;

/** Monte Carlo simulation of the stack. Deterministic for a given seed. */
export function monteCarlo(stack: Stack, bins = 40): MonteCarloResult {
  const n = Math.max(1, Math.min(MAX_SAMPLES, Math.floor(stack.monteCarlo.samples || 0) || 1));
  const rand = mulberry32(stack.monteCarlo.seed);
  const samplers = stack.dimensions.map((d) => ({ dir: d.direction, draw: sampler(d, rand) }));
  const values = new Float64Array(n);
  const { lower, upper } = stack.spec;
  let sum = 0;
  let below = 0;
  let above = 0;
  for (let i = 0; i < n; i++) {
    let gap = 0;
    for (const s of samplers) gap += s.dir * s.draw();
    values[i] = gap;
    sum += gap;
    if (lower !== null && gap < lower) below++;
    else if (upper !== null && gap > upper) above++;
  }
  const mean = sum / n;
  let sq = 0;
  for (let i = 0; i < n; i++) sq += (values[i] - mean) ** 2;
  const sd = n > 1 ? Math.sqrt(sq / (n - 1)) : 0;
  values.sort();
  const min = values[0];
  const max = values[n - 1];

  const binCount = Math.max(1, Math.floor(bins));
  const span = max - min;
  const width = span > 0 ? span / binCount : 1;
  const start = span > 0 ? min : min - 0.5;
  const counts = new Array<number>(binCount).fill(0);
  for (let i = 0; i < n; i++) {
    const idx = span > 0 ? Math.min(binCount - 1, Math.floor((values[i] - start) / width)) : Math.floor(binCount / 2);
    counts[idx]++;
  }

  const out = below + above;
  const yieldFrac = (n - out) / n;
  let cpk: number | null = null;
  if (sd > 0 && (lower !== null || upper !== null)) {
    const sides: number[] = [];
    if (upper !== null) sides.push((upper - mean) / (3 * sd));
    if (lower !== null) sides.push((mean - lower) / (3 * sd));
    cpk = Math.min(...sides);
  }
  const target = stack.targetCpk ?? 1.33;
  const pass = cpk === null ? out === 0 : cpk >= target - 1e-9;

  return {
    samples: n,
    mean,
    sd,
    min,
    max,
    below,
    above,
    yield: yieldFrac,
    ppm: (out / n) * 1e6,
    pass,
    percentiles: {
      p001: quantileSorted(values, 0.00135),
      p01: quantileSorted(values, 0.01),
      p50: quantileSorted(values, 0.5),
      p99: quantileSorted(values, 0.99),
      p999: quantileSorted(values, 0.99865),
    },
    histogram: { start, width, counts },
    cpk,
  };
}
