import type { Dispatch } from 'preact/hooks';
import type { Stack } from '../core';
import type { Action } from '../state';
import { NumberField } from './NumberField';

export function TitleBlock({ stack, dispatch }: { stack: Stack; dispatch: Dispatch<Action> }) {
  const u = stack.units;
  const specError = stack.spec.lower !== null && stack.spec.upper !== null && stack.spec.lower > stack.spec.upper;
  return (
    <section class="panel titleblock" aria-labelledby="tb-title">
      <h2 id="tb-title" class="sr-only">
        Title block and limits
      </h2>
      <div class="tb-grid">
        <label class="tb-cell tb-name">
          <span class="field-label">Title</span>
          <input class="text big" type="text" value={stack.name} onInput={(e) => dispatch({ type: 'meta', patch: { name: (e.target as HTMLInputElement).value } })} />
        </label>
        <label class="tb-cell tb-desc">
          <span class="field-label">Description</span>
          <textarea
            class="text"
            rows={2}
            value={stack.description ?? ''}
            placeholder="What gap is this, and why does it matter?"
            onInput={(e) => {
              const v = (e.target as HTMLTextAreaElement).value;
              dispatch({ type: 'meta', patch: { description: v || undefined } });
            }}
          />
        </label>
        <div class="tb-cell">
          <NumberField visibleLabel label="Min gap" suffix={u} value={stack.spec.lower} allowEmpty placeholder="none" onCommit={(v) => dispatch({ type: 'spec', patch: { lower: v } })} />
        </div>
        <div class="tb-cell">
          <NumberField visibleLabel label="Max gap" suffix={u} value={stack.spec.upper} allowEmpty placeholder="none" onCommit={(v) => dispatch({ type: 'spec', patch: { upper: v } })} />
        </div>
        <fieldset class="tb-cell units">
          <legend class="field-label">Units</legend>
          {(['mm', 'in'] as const).map((x) => (
            <label key={x} class="seg">
              <input type="radio" name="units" value={x} checked={u === x} onChange={() => dispatch({ type: 'units', units: x })} />
              <span>{x}</span>
            </label>
          ))}
        </fieldset>
        <div class="tb-cell">
          <NumberField visibleLabel label="Target Cpk" value={stack.targetCpk ?? 1.33} min={0.01} onCommit={(v) => v !== null && v > 0 && dispatch({ type: 'meta', patch: { targetCpk: v } })} />
        </div>
        <div class="tb-cell">
          <NumberField
            visibleLabel
            label="MC runs"
            value={stack.monteCarlo.samples}
            min={100}
            onCommit={(v) => v !== null && v >= 100 && dispatch({ type: 'monteCarlo', patch: { samples: Math.min(2_000_000, Math.floor(v)) } })}
          />
        </div>
        <div class="tb-cell">
          <NumberField visibleLabel label="Seed" value={stack.monteCarlo.seed} onCommit={(v) => v !== null && dispatch({ type: 'monteCarlo', patch: { seed: Math.floor(v) } })} />
        </div>
      </div>
      {specError && (
        <p class="error" role="alert">
          The min gap is above the max gap.
        </p>
      )}
    </section>
  );
}
