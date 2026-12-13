import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { analyze, convertUnits, decodeShare, encodeShare, monteCarlo, parseStack, serializeStack, suggest, validateStack, type Dimension, type Stack } from '../src/core';

const dimArb: fc.Arbitrary<Dimension> = fc.record({
  id: fc.uuid(),
  name: fc.string({ maxLength: 30 }),
  nominal: fc.double({ min: 0, max: 500, noNaN: true }),
  plus: fc.double({ min: 0, max: 2, noNaN: true }),
  minus: fc.double({ min: 0, max: 2, noNaN: true }),
  direction: fc.constantFrom(1 as const, -1 as const),
  distribution: fc.constantFrom('normal' as const, 'uniform' as const, 'triangular' as const),
  sigma: fc.double({ min: 0.5, max: 6, noNaN: true }),
});

const stackArb: fc.Arbitrary<Stack> = fc
  .record({
    name: fc.string({ maxLength: 40 }),
    units: fc.constantFrom('mm' as const, 'in' as const),
    dimensions: fc.uniqueArray(dimArb, { minLength: 1, maxLength: 12, selector: (d) => d.id }),
    lower: fc.option(fc.double({ min: -5, max: 5, noNaN: true }), { nil: null }),
    width: fc.double({ min: 0, max: 5, noNaN: true }),
    hasUpper: fc.boolean(),
    seed: fc.integer(),
  })
  .map(({ name, units, dimensions, lower, width, hasUpper, seed }) => ({
    version: 1 as const,
    name,
    units,
    dimensions,
    spec: { lower, upper: hasUpper ? (lower ?? 0) + width : null },
    monteCarlo: { samples: 2000, seed },
    targetCpk: 1.33,
  }));

describe('properties', () => {
  it('RSS spread never exceeds worst case for 3σ normal parts', () => {
    fc.assert(
      fc.property(stackArb, (s) => {
        const n = { ...s, dimensions: s.dimensions.map((d) => ({ ...d, distribution: 'normal' as const, sigma: 3 })) };
        const a = analyze(n);
        return a.rss.max - a.rss.min <= a.worstCase.max - a.worstCase.min + 1e-9;
      }),
    );
  });

  it('contributions sum to one whenever there is spread', () => {
    fc.assert(
      fc.property(stackArb, (s) => {
        const a = analyze(s);
        const sum = a.dims.reduce((x, d) => x + d.contribution, 0);
        return a.sd === 0 ? sum === 0 : Math.abs(sum - 1) < 1e-9;
      }),
    );
  });

  it('flipping every direction negates the gap', () => {
    fc.assert(
      fc.property(stackArb, (s) => {
        const f = { ...s, dimensions: s.dimensions.map((d) => ({ ...d, direction: (d.direction * -1) as 1 | -1 })) };
        const a = analyze(s);
        const b = analyze(f);
        return Math.abs(a.mean + b.mean) < 1e-9 && Math.abs(a.sd - b.sd) < 1e-12;
      }),
    );
  });

  it('dimension order does not change the result', () => {
    fc.assert(
      fc.property(stackArb, (s) => {
        const r = { ...s, dimensions: [...s.dimensions].reverse() };
        const a = analyze(s);
        const b = analyze(r);
        return Math.abs(a.mean - b.mean) < 1e-9 && Math.abs(a.sd - b.sd) < 1e-9 && a.worstCase.pass === b.worstCase.pass;
      }),
    );
  });

  it('unit conversion round-trips and keeps the verdict', () => {
    fc.assert(
      fc.property(stackArb, (s) => {
        const back = convertUnits(convertUnits(s, s.units === 'mm' ? 'in' : 'mm'), s.units);
        const a = analyze(s);
        const b = analyze(back);
        return Math.abs(a.mean - b.mean) < 1e-6 && Math.abs(a.sd - b.sd) < 1e-6;
      }),
    );
  });

  it('share links and files round-trip exactly', () => {
    fc.assert(
      fc.property(stackArb, (s) => {
        // JSON has no negative zero, so compare against what JSON keeps.
        const asJson = JSON.parse(JSON.stringify(s));
        expect(decodeShare('#' + encodeShare(s))).toEqual(asJson);
        expect(parseStack(serializeStack(s))).toEqual(asJson);
        expect(validateStack(s)).toEqual([]);
      }),
      { numRuns: 60 },
    );
  });

  it('bounded distributions never leave the worst case band in simulation', () => {
    fc.assert(
      fc.property(stackArb, (s) => {
        const b = { ...s, dimensions: s.dimensions.map((d) => ({ ...d, distribution: 'uniform' as const })) };
        const mc = monteCarlo(b);
        const a = analyze(b);
        return mc.min >= a.worstCase.min - 1e-9 && mc.max <= a.worstCase.max + 1e-9;
      }),
      { numRuns: 40 },
    );
  });

  it('following the scale-all advice reaches the target Cpk', () => {
    fc.assert(
      fc.property(stackArb, (s) => {
        const tip = suggest(s).find((t) => t.kind === 'scale-all' && t.method === 'rss');
        if (!tip || tip.kind !== 'scale-all') return true;
        const scaled = { ...s, dimensions: s.dimensions.map((d) => ({ ...d, plus: d.plus * tip.factor, minus: d.minus * tip.factor, nominal: d.nominal + (d.plus - d.minus) / 2 - ((d.plus - d.minus) / 2) * tip.factor })) };
        const a = analyze(scaled);
        return a.rss.cpk !== null && a.rss.cpk >= 1.33 - 1e-6;
      }),
    );
  });
});
