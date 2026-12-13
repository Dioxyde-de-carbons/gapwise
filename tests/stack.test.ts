import { describe, expect, it } from 'vitest';
import { convertUnits, decodeShare, encodeShare, EXAMPLES, newDimension, newId, newStack, normalizeStack, parseStack, serializeStack, StackError, validateStack } from '../src/core';

describe('stack model', () => {
  it('creates defaults', () => {
    const s = newStack();
    expect(validateStack(s)).toEqual([]);
    expect(newDimension().id).not.toBe(newDimension().id);
    const ids = new Set(Array.from({ length: 1000 }, newId));
    expect(ids.size).toBe(1000);
  });

  it('accepts every example', () => {
    for (const e of EXAMPLES) expect(validateStack(e.stack)).toEqual([]);
  });

  it('converts units both ways', () => {
    const s = EXAMPLES[1].stack;
    const inch = convertUnits(s, 'in');
    expect(inch.units).toBe('in');
    expect(inch.dimensions[0].nominal).toBeCloseTo(40.3 / 25.4, 10);
    expect(inch.spec.lower).toBeCloseTo(0.05 / 25.4, 10);
    expect(convertUnits(inch, 'mm').dimensions[0].nominal).toBeCloseTo(40.3, 9);
    expect(convertUnits(s, 'mm')).toBe(s);
    expect(convertUnits({ ...s, spec: { lower: null, upper: null } }, 'in').spec).toEqual({ lower: null, upper: null });
  });

  it('lists every problem in a bad stack', () => {
    expect(validateStack(null)).toEqual([{ path: '', message: 'must be an object' }]);
    expect(validateStack([])).toHaveLength(1);
    const issues = validateStack({
      version: 2,
      name: 3,
      units: 'cm',
      description: 4,
      targetCpk: -1,
      spec: { lower: 2, upper: 1 },
      monteCarlo: { samples: 0.5, seed: 'x' },
      dimensions: [
        { id: 'a', name: 'ok', nominal: -1, plus: 'x', minus: 0, direction: 2, distribution: 'weird', sigma: 0, note: 5 },
        { id: 'a', name: 1, nominal: 1, plus: -0.3, minus: 0.1, direction: 1, distribution: 'normal', sigma: 3 },
        null,
        { id: '', name: 'x', nominal: 1, plus: 0, minus: 0, direction: 1, distribution: 'normal', sigma: 3 },
      ],
    });
    const paths = issues.map((i) => i.path);
    expect(paths).toEqual(
      expect.arrayContaining([
        'version',
        'name',
        'units',
        'description',
        'targetCpk',
        'spec',
        'monteCarlo.samples',
        'monteCarlo.seed',
        'dimensions[0].nominal',
        'dimensions[0].plus',
        'dimensions[0].direction',
        'dimensions[0].distribution',
        'dimensions[0].sigma',
        'dimensions[0].note',
        'dimensions[1].id',
        'dimensions[1].name',
        'dimensions[1]',
        'dimensions[2]',
        'dimensions[3].id',
      ]),
    );
    expect(validateStack({ version: 1, name: 'x', units: 'mm', spec: null, monteCarlo: null, dimensions: 'no' }).map((i) => i.path)).toEqual(['spec', 'monteCarlo', 'dimensions']);
    expect(validateStack({ version: 1, name: 'x', units: 'mm', spec: { lower: 'a', upper: 1 }, monteCarlo: { samples: 1, seed: 1 }, dimensions: [] })[0].path).toBe('spec.lower');
  });

  it('fills defaults for hand-written files', () => {
    const s = parseStack(JSON.stringify({ dimensions: [{ nominal: 10, tolerance: 0.1 }, { nominal: 9.5, plus: 0.05, minus: 0.05, direction: -1 }], spec: { lower: 0.1 } }));
    expect(s.name).toBe('Untitled stack');
    expect(s.dimensions[0]).toMatchObject({ id: 'd1', name: 'Dimension 1', plus: 0.1, minus: 0.1, direction: 1, distribution: 'normal', sigma: 3 });
    expect(s.spec.upper).toBeNull();
    expect(normalizeStack(5)).toBe(5);
    expect(normalizeStack({ dimensions: [null] })).toMatchObject({ dimensions: [null] });
    const noSpec = normalizeStack({}) as { spec: unknown };
    expect(noSpec.spec).toEqual({ lower: 0, upper: null });
  });

  it('throws a readable error for broken files', () => {
    expect(() => parseStack('{nope')).toThrow(StackError);
    try {
      parseStack(JSON.stringify({ units: 'cm', dimensions: [] }));
    } catch (e) {
      expect(e).toBeInstanceOf(StackError);
      expect((e as StackError).message).toBe('units: must be "mm" or "in"');
    }
    try {
      parseStack('[]');
    } catch (e) {
      expect((e as StackError).message).toBe('must be an object');
    }
  });

  it('serializes with a trailing newline for clean diffs', () => {
    const t = serializeStack(EXAMPLES[0].stack);
    expect(t.endsWith('}\n')).toBe(true);
    expect(t).toContain('\n  "name"');
  });
});

describe('share links', () => {
  it('round-trips', () => {
    const s = EXAMPLES[1].stack;
    const h = encodeShare(s);
    expect(h.startsWith('s=')).toBe(true);
    expect(decodeShare(h)).toEqual(s);
    expect(decodeShare('#' + h)).toEqual(s);
    expect(h).not.toMatch(/[#?&\s]/);
  });
  it('ignores other fragments and rejects damaged ones', () => {
    expect(decodeShare('')).toBeNull();
    expect(decodeShare('#chain')).toBeNull();
    expect(() => decodeShare('#s=%%%')).toThrow();
    expect(() => decodeShare('#s=')).toThrow('damaged');
  });
});
