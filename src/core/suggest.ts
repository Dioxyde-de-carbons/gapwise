import { analyze, band } from './analysis';
import type { Stack } from './types';

export type Suggestion =
  | { kind: 'empty' }
  | { kind: 'no-spec' }
  | { kind: 'recenter'; shift: number }
  | { kind: 'ok-worst-case'; headroom: number }
  | { kind: 'scale-all'; factor: number; method: 'rss' | 'worst-case' }
  | { kind: 'tighten-top'; id: string; name: string; from: number; to: number }
  | { kind: 'top-not-enough'; id: string; name: string }
  | { kind: 'loosen'; factor: number };

/**
 * Plain advice for hitting the target capability: re-centre the nominal, scale every
 * tolerance, or tighten the biggest contributor alone.
 */
export function suggest(stack: Stack): Suggestion[] {
  if (stack.dimensions.length === 0) return [{ kind: 'empty' }];
  const { lower, upper } = stack.spec;
  if (lower === null && upper === null) return [{ kind: 'no-spec' }];
  const a = analyze(stack);
  const target = stack.targetCpk ?? 1.33;
  const out: Suggestion[] = [];

  // A mean outside the limits, or far off centre with both limits, is fixed by moving a nominal.
  if (lower !== null && upper !== null) {
    const centre = (lower + upper) / 2;
    const shift = centre - a.mean;
    const halfSpec = (upper - lower) / 2;
    if (a.mean < lower || a.mean > upper || Math.abs(shift) > halfSpec * 0.25) out.push({ kind: 'recenter', shift });
  } else if (lower !== null && a.mean < lower) {
    out.push({ kind: 'recenter', shift: lower - a.mean });
  } else if (upper !== null && a.mean > upper) {
    out.push({ kind: 'recenter', shift: upper - a.mean });
  }

  const sides: number[] = [];
  if (upper !== null) sides.push(upper - a.mean);
  if (lower !== null) sides.push(a.mean - lower);
  const room = Math.min(...sides);
  if (room <= 0) return out.length ? out : [{ kind: 'recenter', shift: 0 }];

  const sumHalf = a.dims.reduce((s, d) => s + Math.abs(d.half), 0);
  if (a.worstCase.pass) {
    out.push({ kind: 'ok-worst-case', headroom: sumHalf > 0 ? room / sumHalf : Infinity });
  }

  if (a.sd <= 0) return out;
  const requiredSd = room / (3 * target);
  const factor = requiredSd / a.sd;
  if (factor < 1) {
    out.push({ kind: 'scale-all', factor, method: 'rss' });
    const sorted = [...a.dims].sort((x, y) => y.contribution - x.contribution);
    const top = sorted[0];
    const others = a.sd * a.sd - top.sd * top.sd;
    const needed = requiredSd * requiredSd - others;
    if (needed > 0) {
      const dim = stack.dimensions.find((d) => d.id === top.id)!;
      const ratio = Math.sqrt(needed) / top.sd;
      out.push({ kind: 'tighten-top', id: top.id, name: top.name, from: band(dim).half, to: band(dim).half * ratio });
    } else {
      out.push({ kind: 'top-not-enough', id: top.id, name: top.name });
    }
  } else if (factor > 1.25) {
    out.push({ kind: 'loosen', factor });
  }
  if (!a.worstCase.pass && sumHalf > 0) {
    out.push({ kind: 'scale-all', factor: room / sumHalf, method: 'worst-case' });
  }
  return out;
}
