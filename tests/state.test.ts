import { describe, expect, it } from 'vitest';
import { EXAMPLES, newStack } from '../src/core';
import { reducer } from '../src/state';

describe('reducer', () => {
  const s = EXAMPLES[1].stack;
  it('replaces and edits metadata', () => {
    const n = newStack();
    expect(reducer(s, { type: 'replace', stack: n })).toBe(n);
    expect(reducer(s, { type: 'meta', patch: { name: 'X' } }).name).toBe('X');
    expect(reducer(s, { type: 'monteCarlo', patch: { seed: 9 } }).monteCarlo).toEqual({ samples: s.monteCarlo.samples, seed: 9 });
    expect(reducer(s, { type: 'spec', patch: { upper: null } }).spec).toEqual({ lower: 0.05, upper: null });
    expect(reducer(s, { type: 'units', units: 'in' }).units).toBe('in');
  });
  it('adds rows with sensible defaults per unit', () => {
    const a = reducer(s, { type: 'addDim' });
    expect(a.dimensions).toHaveLength(5);
    expect(a.dimensions[4]).toMatchObject({ name: 'Dimension 5', nominal: 10, plus: 0.1 });
    const inch = reducer({ ...s, units: 'in' }, { type: 'addDim', dim: { name: 'Pin' } });
    expect(inch.dimensions[4]).toMatchObject({ name: 'Pin', nominal: 0.5, plus: 0.005 });
  });
  it('updates, duplicates, moves and removes rows', () => {
    const id = s.dimensions[1].id;
    expect(reducer(s, { type: 'updateDim', id, patch: { nominal: 13 } }).dimensions[1].nominal).toBe(13);
    const dup = reducer(s, { type: 'duplicateDim', id });
    expect(dup.dimensions).toHaveLength(5);
    expect(dup.dimensions[2].name).toBe('Bearing width (copy)');
    expect(dup.dimensions[2].id).not.toBe(id);
    expect(reducer(s, { type: 'duplicateDim', id: 'nope' })).toBe(s);
    const up = reducer(s, { type: 'moveDim', id, delta: -1 });
    expect(up.dimensions[0].id).toBe(id);
    expect(reducer(s, { type: 'moveDim', id: s.dimensions[0].id, delta: -1 })).toBe(s);
    expect(reducer(s, { type: 'moveDim', id: s.dimensions[3].id, delta: 1 })).toBe(s);
    expect(reducer(s, { type: 'moveDim', id: 'nope', delta: 1 })).toBe(s);
    expect(reducer(s, { type: 'removeDim', id }).dimensions.map((d) => d.id)).not.toContain(id);
  });
});
