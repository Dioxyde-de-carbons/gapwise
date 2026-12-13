import { fmt, type MonteCarloResult, type Stack } from '../core';

const W = 640;
const H = 220;
const L = 8;
const R = 8;
const T = 18;
const B = 34;

export function Histogram({ stack, mc, wc }: { stack: Stack; mc: MonteCarloResult; wc: { min: number; max: number } }) {
  const u = stack.units;
  const { lower, upper } = stack.spec;
  const { start, width, counts } = mc.histogram;
  const end = start + width * counts.length;
  const marks = [start, end, wc.min, wc.max];
  if (lower !== null) marks.push(lower);
  if (upper !== null) marks.push(upper);
  const lo = Math.min(...marks);
  const hi = Math.max(...marks);
  const pad = (hi - lo) * 0.04 || 1;
  const x0 = lo - pad;
  const x1 = hi + pad;
  const sx = (v: number) => L + ((v - x0) / (x1 - x0)) * (W - L - R);
  const maxC = Math.max(...counts, 1);
  const sy = (c: number) => H - B - (c / maxC) * (H - B - T);
  const out = (mid: number) => (lower !== null && mid < lower) || (upper !== null && mid > upper);
  const desc = `Histogram of ${mc.samples.toLocaleString('en-US')} simulated gaps from ${fmt(mc.min, u)} to ${fmt(mc.max, u)} ${u}. ${
    mc.below + mc.above
  } fall outside the limits.`;

  return (
    <figure class="hist">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={desc} preserveAspectRatio="xMidYMid meet">
        <line class="axis" x1={L} x2={W - R} y1={H - B} y2={H - B} />
        {counts.map((c, i) => {
          const a = start + i * width;
          const mid = a + width / 2;
          const xa = sx(a);
          const xb = sx(a + width);
          return <rect key={i} class={out(mid) ? 'bar out' : 'bar'} x={xa + 0.5} width={Math.max(0.5, xb - xa - 1)} y={sy(c)} height={H - B - sy(c)} />;
        })}
        <g class="wc">
          <line x1={sx(wc.min)} x2={sx(wc.min)} y1={T - 6} y2={H - B} />
          <line x1={sx(wc.max)} x2={sx(wc.max)} y1={T - 6} y2={H - B} />
          <line class="wc-span" x1={sx(wc.min)} x2={sx(wc.max)} y1={T - 2} y2={T - 2} />
          <text x={(sx(wc.min) + sx(wc.max)) / 2} y={T - 6} text-anchor="middle">
            worst case
          </text>
        </g>
        {lower !== null && (
          <g class="limit">
            <line x1={sx(lower)} x2={sx(lower)} y1={T} y2={H - B + 6} />
            <text x={sx(lower)} y={H - B + 18} text-anchor="middle">
              min {fmt(lower, u)}
            </text>
          </g>
        )}
        {upper !== null && (
          <g class="limit">
            <line x1={sx(upper)} x2={sx(upper)} y1={T} y2={H - B + 6} />
            <text x={sx(upper)} y={H - B + 18} text-anchor="middle">
              max {fmt(upper, u)}
            </text>
          </g>
        )}
        <g class="meanline">
          <line x1={sx(mc.mean)} x2={sx(mc.mean)} y1={T} y2={H - B} />
          <text x={sx(mc.mean)} y={H - 4} text-anchor="middle">
            mean {fmt(mc.mean, u)}
          </text>
        </g>
      </svg>
    </figure>
  );
}
