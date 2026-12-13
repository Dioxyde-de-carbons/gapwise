import { describe, expect, it } from 'vitest';
import { analyze, describeSuggestion, EXAMPLES, suggest, type Suggestion } from '../src/core';
import { stackOf } from './helpers';

const kinds = (s: Suggestion[]) => s.map((x) => x.kind);

describe('suggest', () => {
  it('asks for dimensions or limits first', () => {
    expect(suggest(stackOf([]))).toEqual([{ kind: 'empty' }]);
    expect(suggest(stackOf([{}]))).toEqual([{ kind: 'no-spec' }]);
  });

  it('suggests tightening the printed lid', () => {
    const tips = suggest(EXAMPLES[0].stack);
    expect(kinds(tips)).toEqual(['scale-all', 'tighten-top', 'scale-all']);
    const top = tips[1];
    if (top.kind !== 'tighten-top') throw new Error('expected tighten-top');
    // Apply the advice and check it reaches the target.
    const fixed = { ...EXAMPLES[0].stack, dimensions: EXAMPLES[0].stack.dimensions.map((d) => (d.id === top.id ? { ...d, plus: top.to, minus: top.to } : d)) };
    expect(analyze(fixed).rss.cpk).toBeCloseTo(1.33, 6);
  });

  it('confirms a design that passes worst case', () => {
    expect(kinds(suggest(EXAMPLES[1].stack))).toEqual(['ok-worst-case']);
    expect(kinds(suggest(EXAMPLES[2].stack))).toEqual(['ok-worst-case', 'loosen']);
  });

  it('asks to re-centre an off-centre or out-of-spec mean', () => {
    const s = stackOf([{ nominal: 1, plus: 0.01, minus: 0.01 }], { spec: { lower: 2, upper: 3 } });
    const tips = suggest(s);
    expect(tips[0]).toEqual({ kind: 'recenter', shift: 1.5 });
    const low = suggest(stackOf([{ nominal: 1 }], { spec: { lower: 2, upper: null } }));
    expect(low[0]).toEqual({ kind: 'recenter', shift: 1 });
    const high = suggest(stackOf([{ nominal: 5 }], { spec: { lower: null, upper: 2 } }));
    expect(high[0]).toEqual({ kind: 'recenter', shift: -3 });
    const off = suggest(stackOf([{ nominal: 2.1, plus: 0.01, minus: 0.01 }], { spec: { lower: 2, upper: 3 } }));
    expect(off[0].kind).toBe('recenter');
  });

  it('says when one dimension alone cannot fix it', () => {
    const s = stackOf(
      [
        { nominal: 10, plus: 0.1, minus: 0.1 },
        { nominal: 9.5, plus: 0.1, minus: 0.1, direction: -1 },
        { nominal: 0, plus: 0.1, minus: 0.1 },
      ],
      { spec: { lower: 0.4, upper: 0.6 } },
    );
    expect(kinds(suggest(s))).toContain('top-not-enough');
  });

  it('handles a mean exactly on a limit', () => {
    const s = stackOf([{ nominal: 2, plus: 0.1, minus: 0.1 }], { spec: { lower: 2, upper: null } });
    expect(suggest(s)).toEqual([{ kind: 'recenter', shift: 0 }]);
  });

  it('handles zero spread', () => {
    const s = stackOf([{ nominal: 2, plus: 0, minus: 0 }], { spec: { lower: 1, upper: 3 } });
    expect(kinds(suggest(s))).toEqual(['ok-worst-case']);
  });

  it('describes every suggestion in plain words', () => {
    const s = EXAMPLES[0].stack;
    const all: Suggestion[] = [
      { kind: 'empty' },
      { kind: 'no-spec' },
      { kind: 'recenter', shift: 0.2 },
      { kind: 'recenter', shift: 0 },
      { kind: 'ok-worst-case', headroom: 1.5 },
      { kind: 'ok-worst-case', headroom: Infinity },
      { kind: 'scale-all', factor: 0.8, method: 'rss' },
      { kind: 'scale-all', factor: 0.75, method: 'worst-case' },
      { kind: 'tighten-top', id: 'a', name: 'Box', from: 0.2, to: 0.1 },
      { kind: 'top-not-enough', id: 'a', name: 'Box' },
      { kind: 'loosen', factor: 1.5 },
    ];
    const texts = all.map((t) => describeSuggestion(t, s));
    expect(texts[2]).toContain('+0.200 mm');
    expect(texts[4]).toContain('50%');
    expect(texts[6]).toContain('80%');
    expect(texts[8]).toContain('±0.100');
    expect(texts[10]).toContain('50% looser');
    for (const t of texts) expect(t.length).toBeGreaterThan(10);
  });
});
