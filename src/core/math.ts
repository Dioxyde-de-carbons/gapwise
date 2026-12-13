/** Error function, Abramowitz and Stegun 7.1.26 refined with a series for small x (max error ~1e-12 after refinement). */
export function erf(x: number): number {
  if (Number.isNaN(x)) return NaN;
  if (x === Infinity) return 1;
  if (x === -Infinity) return -1;
  const sign = x < 0 ? -1 : 1;
  const ax = Math.abs(x);
  if (ax < 2) {
    // Maclaurin series converges fast here.
    let sum = ax;
    let term = ax;
    const x2 = ax * ax;
    for (let n = 1; n < 200; n++) {
      term *= -x2 / n;
      const add = term / (2 * n + 1);
      sum += add;
      if (Math.abs(add) < 1e-17 * Math.abs(sum)) break;
    }
    return sign * (2 / Math.sqrt(Math.PI)) * sum;
  }
  // Continued fraction for erfc for larger x.
  return sign * (1 - erfcLarge(ax));
}

function erfcLarge(x: number): number {
  // Lentz continued fraction: erfc(x) = exp(-x^2)/sqrt(pi) * 1/(x + 1/2/(x + 1/(x + 3/2/(x + ...))))
  const tiny = 1e-300;
  let f = x;
  let c = x;
  let d = 0;
  for (let i = 1; i < 300; i++) {
    const a = i / 2;
    d = x + a * d;
    d = Math.abs(d) < tiny ? tiny : d;
    c = x + a / c;
    c = Math.abs(c) < tiny ? tiny : c;
    d = 1 / d;
    const delta = c * d;
    f *= delta;
    if (Math.abs(delta - 1) < 1e-16) break;
  }
  return Math.exp(-x * x) / Math.sqrt(Math.PI) / f;
}

/** Standard normal cumulative distribution. */
export function normalCdf(z: number): number {
  if (z < -8) {
    return 0.5 * erfcLarge(-z / Math.SQRT2);
  }
  if (z > 8) return 1 - 0.5 * erfcLarge(z / Math.SQRT2);
  return 0.5 * (1 + erf(z / Math.SQRT2));
}

/** Probability that a normal(mean, sd) sample lands in [lower, upper]. Null limits are open. */
export function normalInterval(mean: number, sd: number, lower: number | null, upper: number | null): number {
  if (sd <= 0) {
    const okLow = lower === null || mean >= lower;
    const okHigh = upper === null || mean <= upper;
    return okLow && okHigh ? 1 : 0;
  }
  const pLow = lower === null ? 0 : normalCdf((lower - mean) / sd);
  const pHigh = upper === null ? 1 : normalCdf((upper - mean) / sd);
  return Math.max(0, Math.min(1, pHigh - pLow));
}

/** Small, fast, seedable PRNG (mulberry32). Returns values in [0, 1). */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Round to a number of significant decimals for display without floating noise. */
export function round(value: number, decimals = 6): number {
  if (!Number.isFinite(value)) return value;
  const f = 10 ** decimals;
  const r = Math.round((value + Number.EPSILON * Math.sign(value)) * f) / f;
  return Object.is(r, -0) ? 0 : r;
}

/** Linear-interpolated quantile of a sorted array. */
export function quantileSorted(sorted: ArrayLike<number>, q: number): number {
  const n = sorted.length;
  if (n === 0) return NaN;
  if (n === 1) return sorted[0];
  const pos = Math.min(Math.max(q, 0), 1) * (n - 1);
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
}
