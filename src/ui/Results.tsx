import { describeSuggestion, fmt, pct, ppm, ratio, suggest, type Analysis, type MonteCarloResult, type Stack } from '../core';
import { Histogram } from './Histogram';

interface Props {
  stack: Stack;
  analysis: Analysis;
  mc: MonteCarloResult | null;
  running: boolean;
}

function Stamp({ pass, pending }: { pass: boolean | null; pending?: boolean }) {
  if (pending || pass === null) return <span class="stamp pending">—</span>;
  return <span class={`stamp ${pass ? 'ok' : 'bad'}`}>{pass ? 'Pass' : 'Fail'}</span>;
}

export function Results({ stack, analysis: a, mc, running }: Props) {
  const u = stack.units;
  const hasDims = stack.dimensions.length > 0;
  const hasSpec = stack.spec.lower !== null || stack.spec.upper !== null;
  const tips = suggest(stack);
  const sorted = a.dims.map((d, i) => ({ ...d, i })).sort((x, y) => y.contribution - x.contribution);

  return (
    <section class="panel results" aria-labelledby="results-title">
      <header class="panel-head">
        <h2 id="results-title">
          <span class="zone">B</span> Results
        </h2>
      </header>
      <div class="methods" aria-live="polite">
        <article class="method" data-testid="method-wc">
          <h3>Worst case</h3>
          <p class="range">
            {hasDims ? `${fmt(a.worstCase.min, u)} … ${fmt(a.worstCase.max, u)}` : '—'} <span class="unit">{u}</span>
          </p>
          <p class="meta">Every part at its limit at once.</p>
          <Stamp pass={hasDims && hasSpec ? a.worstCase.pass : null} />
        </article>
        <article class="method" data-testid="method-rss">
          <h3>RSS ±3σ</h3>
          <p class="range">
            {hasDims ? `${fmt(a.rss.min, u)} … ${fmt(a.rss.max, u)}` : '—'} <span class="unit">{u}</span>
          </p>
          <p class="meta">
            Cpk <strong>{ratio(a.rss.cpk)}</strong> · {hasSpec ? `${ppm(1 - a.rss.yield)} ppm out` : 'no limits set'}
          </p>
          <Stamp pass={hasDims && hasSpec ? a.rss.pass : null} />
        </article>
        <article class="method" data-testid="method-mc" aria-busy={running}>
          <h3>Monte Carlo</h3>
          <p class="range">
            {mc ? `${fmt(mc.min, u)} … ${fmt(mc.max, u)}` : '—'} <span class="unit">{u}</span>
          </p>
          <p class="meta">
            {mc ? (
              <>
                Cpk <strong>{ratio(mc.cpk)}</strong> · {hasSpec ? `${ppm(1 - mc.yield)} ppm out` : 'no limits set'} · {mc.samples.toLocaleString('en-US')} runs
              </>
            ) : running ? (
              'Simulating…'
            ) : (
              'Add dimensions to simulate.'
            )}
          </p>
          <Stamp pass={mc && hasSpec ? mc.pass : null} pending={running && !mc} />
        </article>
      </div>
      {mc && hasDims && <Histogram stack={stack} mc={mc} wc={a.worstCase} />}
      {mc && (
        <dl class="stats">
          <div>
            <dt>Mean</dt>
            <dd>{fmt(mc.mean, u)}</dd>
          </div>
          <div>
            <dt>Std dev</dt>
            <dd>{fmt(mc.sd, u)}</dd>
          </div>
          <div>
            <dt>Yield</dt>
            <dd>{pct(mc.yield, 3)}</dd>
          </div>
          <div>
            <dt>Too tight</dt>
            <dd>{mc.below.toLocaleString('en-US')}</dd>
          </div>
          <div>
            <dt>Too loose</dt>
            <dd>{mc.above.toLocaleString('en-US')}</dd>
          </div>
        </dl>
      )}
      {hasDims && (
        <div class="contrib">
          <h3>What drives the variation</h3>
          <ol>
            {sorted.map((d) => (
              <li key={d.id}>
                <span class="c-label">
                  <span class="balloon small" aria-hidden="true">
                    {d.i + 1}
                  </span>
                  {d.name || `Dimension ${d.i + 1}`}
                </span>
                <span class="c-bar" aria-hidden="true">
                  <span style={{ width: `${(d.contribution * 100).toFixed(1)}%` }} />
                </span>
                <span class="c-pct">{pct(d.contribution, 1)}</span>
              </li>
            ))}
          </ol>
        </div>
      )}
      <div class="tips">
        <h3>Suggestions</h3>
        <ul data-testid="suggestions">
          {tips.map((t, i) => (
            <li key={i}>{describeSuggestion(t, stack)}</li>
          ))}
        </ul>
      </div>
    </section>
  );
}
