import { describe, expect, it } from 'vitest';
import { EXAMPLES, markdownReport } from '../src/core';
import { stackOf } from './helpers';

describe('markdownReport', () => {
  it('has the chain, the results and the advice', () => {
    const md = markdownReport(EXAMPLES[0].stack);
    expect(md).toMatch(/^# Tolerance stack: 3D-printed box lid/);
    expect(md).toContain('| 1 | Box opening width | + | 60.000 | 0.200 | 0.200 | normal (±3σ) | 50.0% |');
    expect(md).toContain('| Worst case | 0.000 | 0.800 | — | — | Fail |');
    expect(md).toMatch(/\| RSS \(±3σ\) \| 0\.117 \| 0\.683 \| 1,46\d \| 1\.06 \| Fail \|/);
    expect(md).toContain('Monte Carlo (100,000 runs, seed 1)');
    expect(md).toContain('## Suggestions');
  });
  it('escapes table characters and skips simulation for an empty stack', () => {
    const md = markdownReport(stackOf([{ name: 'a | b\nc', distribution: 'uniform' }], { name: 'x|y', description: 'line' }));
    expect(md).toContain('a \\| b c');
    expect(md).toContain('# Tolerance stack: x\\|y');
    expect(md).toContain('| uniform |');
    const empty = markdownReport(stackOf([]));
    expect(empty).not.toContain('Monte Carlo (');
    expect(empty).toContain('Add the dimensions');
  });
});
