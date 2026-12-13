import { analyze, monteCarlo } from './analysis';
import { fmt, pct, ppm, ratio } from './format';
import { suggest, type Suggestion } from './suggest';
import type { Stack } from './types';

export function describeSuggestion(s: Suggestion, stack: Stack): string {
  const u = stack.units;
  switch (s.kind) {
    case 'empty':
      return 'Add the dimensions in the chain to see results.';
    case 'no-spec':
      return 'Set a smallest or largest allowed gap to judge pass or fail.';
    case 'recenter':
      return s.shift === 0
        ? 'The average gap sits on a limit. Change a nominal size to move it inside.'
        : `Move the average gap by ${fmt(s.shift, u, true)} ${u} (change one nominal size) to centre it between the limits.`;
    case 'ok-worst-case':
      return Number.isFinite(s.headroom)
        ? `Every part can be at its limit and the assembly still works. You could widen all tolerances by ${Math.max(0, (s.headroom - 1) * 100).toFixed(0)}% and still pass worst case.`
        : 'Every part can be at its limit and the assembly still works.';
    case 'scale-all':
      return s.method === 'rss'
        ? `To reach Cpk ${ratio(stack.targetCpk ?? 1.33)}, tighten every tolerance to ${(s.factor * 100).toFixed(0)}% of its current size.`
        : `To pass worst case, tighten every tolerance to ${(s.factor * 100).toFixed(0)}% of its current size.`;
    case 'tighten-top':
      return `Or tighten only "${s.name}" from ±${fmt(s.from, u)} to ±${fmt(s.to, u)} ${u}. It is the biggest contributor.`;
    case 'top-not-enough':
      return `Tightening "${s.name}" alone is not enough. Other dimensions must tighten too.`;
    case 'loosen':
      return `There is room to spare: tolerances could be ${((s.factor - 1) * 100).toFixed(0)}% looser and still reach the target Cpk, which can cut part cost.`;
  }
}

/** A Markdown report of a stack, ready for a design review, a pull request or a wiki. */
export function markdownReport(stack: Stack): string {
  const u = stack.units;
  const a = analyze(stack);
  const mc = stack.dimensions.length ? monteCarlo(stack) : null;
  const lines: string[] = [];
  const esc = (t: string) => t.replace(/\|/g, '\\|').replace(/\n/g, ' ');
  lines.push(`# Tolerance stack: ${esc(stack.name)}`, '');
  if (stack.description) lines.push(esc(stack.description), '');
  lines.push(
    `Units: ${u}. Gap limits: ${fmt(stack.spec.lower, u)} to ${fmt(stack.spec.upper, u)}. Target Cpk: ${ratio(stack.targetCpk ?? 1.33)}.`,
    '',
    '## Chain',
    '',
    '| # | Dimension | Dir | Nominal | + | − | Distribution | Contribution |',
    '|---|---|---|---|---|---|---|---|',
  );
  stack.dimensions.forEach((d, i) => {
    const c = a.dims[i]?.contribution ?? 0;
    lines.push(
      `| ${i + 1} | ${esc(d.name)} | ${d.direction > 0 ? '+' : '−'} | ${fmt(d.nominal, u)} | ${fmt(d.plus, u)} | ${fmt(d.minus, u)} | ${d.distribution}${d.distribution === 'normal' ? ` (±${d.sigma}σ)` : ''} | ${pct(c, 1)} |`,
    );
  });
  lines.push(
    '',
    '## Results',
    '',
    '| Method | Min gap | Max gap | Out of spec (ppm) | Cpk | Verdict |',
    '|---|---|---|---|---|---|',
    `| Worst case | ${fmt(a.worstCase.min, u)} | ${fmt(a.worstCase.max, u)} | — | — | ${a.worstCase.pass ? 'Pass' : 'Fail'} |`,
    `| RSS (±3σ) | ${fmt(a.rss.min, u)} | ${fmt(a.rss.max, u)} | ${ppm(1 - a.rss.yield)} | ${ratio(a.rss.cpk)} | ${a.rss.pass ? 'Pass' : 'Fail'} |`,
  );
  if (mc) {
    lines.push(
      `| Monte Carlo (${mc.samples.toLocaleString('en-US')} runs, seed ${stack.monteCarlo.seed}) | ${fmt(mc.min, u)} | ${fmt(mc.max, u)} | ${ppm(1 - mc.yield)} | ${ratio(mc.cpk)} | ${mc.pass ? 'Pass' : 'Fail'} |`,
    );
  }
  lines.push('', `Nominal gap ${fmt(a.nominalGap, u)} ${u}, mean ${fmt(a.mean, u)} ${u}, standard deviation ${fmt(a.sd, u)} ${u}.`, '', '## Suggestions', '');
  for (const s of suggest(stack)) lines.push(`- ${describeSuggestion(s, stack)}`);
  lines.push('', '_Made with Gapwise, free and open-source tolerance analysis._', '');
  return lines.join('\n');
}
