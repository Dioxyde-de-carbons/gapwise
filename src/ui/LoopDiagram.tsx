import { fmt, type Stack } from '../core';

const W = 640;
const ROW = 30;
const PAD = 36;

/** The classic stack-up loop diagram: each dimension is an arrow that starts where the last one ended. */
export function LoopDiagram({ stack, gap }: { stack: Stack; gap: number }) {
  const dims = stack.dimensions;
  if (dims.length === 0) return null;
  const starts: number[] = [];
  let pos = 0;
  for (const d of dims) {
    starts.push(pos);
    pos += d.direction * d.nominal;
  }
  const all = [0, ...starts, pos];
  const lo = Math.min(...all);
  const hi = Math.max(...all);
  const span = hi - lo || 1;
  const x = (v: number) => PAD + ((v - lo) / span) * (W - 2 * PAD);
  const H = (dims.length + 1) * ROW + 24;
  const gapY = (dims.length + 0.5) * ROW + 12;
  const summary = `Loop diagram: ${dims.length} dimensions chained from the datum, ending at a nominal gap of ${fmt(gap, stack.units)} ${stack.units}.`;

  return (
    <figure class="loop">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={summary} preserveAspectRatio="xMidYMid meet">
        <defs>
          <marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M0,1 L10,5 L0,9 z" class="arrow-head" />
          </marker>
          <marker id="arrow-gap" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M0,1 L10,5 L0,9 z" class="arrow-head gap" />
          </marker>
        </defs>
        <line class="datum" x1={x(0)} x2={x(0)} y1={4} y2={H - 4} />
        <text class="datum-label" x={x(0) + 4} y={12}>
          DATUM
        </text>
        <line class="datum end" x1={x(pos)} x2={x(pos)} y1={gapY - 14} y2={H - 4} />
        {dims.map((d, i) => {
          const y = (i + 0.5) * ROW + 12;
          const x1 = x(starts[i]);
          const x2 = x(starts[i] + d.direction * d.nominal);
          const mid = (x1 + x2) / 2;
          const short = Math.abs(x2 - x1) < 2;
          return (
            <g key={d.id} class={d.direction > 0 ? 'vec opens' : 'vec closes'}>
              <line class="ext" x1={x1} x2={x1} y1={y - 8} y2={y + 8} />
              {!short && <line class="shaft" x1={x1} x2={x2} y1={y} y2={y} marker-end="url(#arrow)" />}
              <circle class="balloon-svg" cx={mid} cy={y - 10} r={8} />
              <text class="balloon-num" x={mid} y={y - 6.5} text-anchor="middle">
                {i + 1}
              </text>
            </g>
          );
        })}
        <g class="vec gap">
          <line class="shaft" x1={x(0)} x2={x(pos)} y1={gapY} y2={gapY} marker-end={Math.abs(x(pos) - x(0)) > 2 ? 'url(#arrow-gap)' : undefined} />
          <text
            class="gap-label"
            {...(Math.abs(x(pos) - x(0)) < 120
              ? { x: Math.max(x(0), x(pos)) + 10, 'text-anchor': 'start' }
              : { x: (x(0) + x(pos)) / 2, 'text-anchor': 'middle' })}
            y={gapY + 15}
          >
            GAP {fmt(gap, stack.units)}
          </text>
        </g>
      </svg>
    </figure>
  );
}
