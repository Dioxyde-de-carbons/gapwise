import type { Dispatch } from 'preact/hooks';
import { ISO_CLASS_NAMES, MM_PER_IN, PROCESS_PRESETS, fmt, iso2768, pct, type Analysis, type Dimension, type IsoClass, type Stack } from '../core';
import type { Action } from '../state';
import { NumberField } from './NumberField';

interface Props {
  stack: Stack;
  analysis: Analysis;
  dispatch: Dispatch<Action>;
}

function applyPreset(stack: Stack, d: Dimension, value: string): Partial<Dimension> | string {
  const toUnits = (mm: number) => (stack.units === 'in' ? Number((mm / MM_PER_IN).toPrecision(6)) : mm);
  if (value.startsWith('iso-')) {
    const cls = value.slice(4) as IsoClass;
    const nominalMm = stack.units === 'in' ? d.nominal * MM_PER_IN : d.nominal;
    const t = iso2768(nominalMm, cls);
    if (t === null) return `ISO 2768-${cls} gives no tolerance for this size.`;
    return { plus: toUnits(t), minus: toUnits(t), distribution: 'normal' };
  }
  const p = PROCESS_PRESETS.find((x) => `proc-${x.id}` === value);
  if (!p) return {};
  return { plus: toUnits(p.tolerance), minus: toUnits(p.tolerance), distribution: p.distribution };
}

export function ChainTable({ stack, analysis, dispatch, onNotice }: Props & { onNotice: (msg: string) => void }) {
  const u = stack.units;
  const count = stack.dimensions.length;
  return (
    <section class="panel chain" aria-labelledby="chain-title">
      <header class="panel-head">
        <h2 id="chain-title">
          <span class="zone">A</span> Tolerance chain
        </h2>
        <p class="hint">Walk the loop from one side of the gap to the other. Lengths that make the gap bigger are +, lengths that make it smaller are −.</p>
      </header>
      {count === 0 ? (
        <p class="empty">No dimensions yet. Add the first part of the chain, open an example, or open the CSV that Onshape's inspection table exports.</p>
      ) : (
        <div class="table-wrap">
          <table class="dims">
            <caption class="sr-only">Dimensions in the chain, {count} rows</caption>
            <thead>
              <tr>
                <th scope="col" class="c-n">#</th>
                <th scope="col" class="c-name">Dimension</th>
                <th scope="col" class="c-dir">Effect</th>
                <th scope="col" class="c-num">Nominal</th>
                <th scope="col" class="c-num">+ tol</th>
                <th scope="col" class="c-num">− tol</th>
                <th scope="col" class="c-dist">Distribution</th>
                <th scope="col" class="c-share">Share</th>
                <th scope="col" class="c-act">
                  <span class="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {stack.dimensions.map((d, i) => {
                const share = analysis.dims[i]?.contribution ?? 0;
                const label = d.name || `Dimension ${i + 1}`;
                return (
                  <tr key={d.id} data-testid="dim-row">
                    <td class="c-n" data-label="#">
                      <span class="balloon" aria-hidden="true">{i + 1}</span>
                      <span class="sr-only">Row {i + 1}</span>
                    </td>
                    <td class="c-name" data-label="Dimension">
                      <input
                        class="text"
                        type="text"
                        aria-label={`Name of row ${i + 1}`}
                        value={d.name}
                        onInput={(e) => dispatch({ type: 'updateDim', id: d.id, patch: { name: (e.target as HTMLInputElement).value } })}
                      />
                      <input
                        class="text note"
                        type="text"
                        aria-label={`Note for ${label}`}
                        placeholder="Note (process, material, source)"
                        value={d.note ?? ''}
                        onInput={(e) => {
                          const v = (e.target as HTMLInputElement).value;
                          dispatch({ type: 'updateDim', id: d.id, patch: { note: v || undefined } });
                        }}
                      />
                    </td>
                    <td class="c-dir" data-label="Effect">
                      <button
                        type="button"
                        class={`dir ${d.direction > 0 ? 'opens' : 'closes'}`}
                        aria-label={`${label}: ${d.direction > 0 ? 'opens the gap' : 'closes the gap'}. Switch direction`}
                        title="Switch between opening and closing the gap"
                        onClick={() => dispatch({ type: 'updateDim', id: d.id, patch: { direction: d.direction > 0 ? -1 : 1 } })}
                      >
                        <span aria-hidden="true">{d.direction > 0 ? '+' : '−'}</span>
                        <span class="dir-word" aria-hidden="true">{d.direction > 0 ? 'opens' : 'closes'}</span>
                      </button>
                    </td>
                    <td class="c-num" data-label="Nominal">
                      <NumberField label={`Nominal of ${label} (${u})`} value={d.nominal} min={0} onCommit={(v) => dispatch({ type: 'updateDim', id: d.id, patch: { nominal: v ?? 0 } })} />
                    </td>
                    <td class="c-num" data-label="+ tol">
                      <NumberField label={`Plus tolerance of ${label} (${u})`} value={d.plus} onCommit={(v) => dispatch({ type: 'updateDim', id: d.id, patch: { plus: v ?? 0 } })} />
                    </td>
                    <td class="c-num" data-label="− tol">
                      <NumberField label={`Minus tolerance of ${label} (${u})`} value={d.minus} onCommit={(v) => dispatch({ type: 'updateDim', id: d.id, patch: { minus: v ?? 0 } })} />
                    </td>
                    <td class="c-dist" data-label="Distribution">
                      <select
                        aria-label={`Distribution of ${label}`}
                        value={d.distribution}
                        onChange={(e) => dispatch({ type: 'updateDim', id: d.id, patch: { distribution: (e.target as HTMLSelectElement).value as Dimension['distribution'] } })}
                      >
                        <option value="normal">Normal</option>
                        <option value="uniform">Uniform</option>
                        <option value="triangular">Triangular</option>
                      </select>
                      {d.distribution === 'normal' && (
                        <label class="sigma">
                          <span>±</span>
                          <NumberField label={`Sigma level of ${label}`} value={d.sigma} min={0.1} onCommit={(v) => v !== null && v > 0 && dispatch({ type: 'updateDim', id: d.id, patch: { sigma: v } })} />
                          <span>σ</span>
                        </label>
                      )}
                    </td>
                    <td class="c-share" data-label="Share">
                      <span class="share" style={{ '--w': `${(share * 100).toFixed(1)}%` }}>
                        {pct(share, 0)}
                      </span>
                    </td>
                    <td class="c-act" data-label="Actions">
                      <select
                        class="preset"
                        aria-label={`Apply a standard tolerance to ${label}`}
                        value=""
                        onChange={(e) => {
                          const sel = e.target as HTMLSelectElement;
                          const res = applyPreset(stack, d, sel.value);
                          sel.value = '';
                          if (typeof res === 'string') onNotice(res);
                          else {
                            dispatch({ type: 'updateDim', id: d.id, patch: res });
                            if (res.plus !== undefined) onNotice(`${label}: tolerance set to ±${fmt(res.plus, u)} ${u}.`);
                          }
                        }}
                      >
                        <option value="" disabled>
                          Preset…
                        </option>
                        <optgroup label="ISO 2768-1 general">
                          {(Object.keys(ISO_CLASS_NAMES) as IsoClass[]).map((c) => (
                            <option value={`iso-${c}`} key={c}>
                              {c} ({ISO_CLASS_NAMES[c]})
                            </option>
                          ))}
                        </optgroup>
                        <optgroup label="Typical process">
                          {PROCESS_PRESETS.map((p) => (
                            <option value={`proc-${p.id}`} key={p.id}>
                              {p.label} ±{p.tolerance} mm
                            </option>
                          ))}
                        </optgroup>
                      </select>
                      <div class="row-btns">
                        <button type="button" class="icon" aria-label={`Move ${label} up`} disabled={i === 0} onClick={() => dispatch({ type: 'moveDim', id: d.id, delta: -1 })}>
                          ↑
                        </button>
                        <button type="button" class="icon" aria-label={`Move ${label} down`} disabled={i === count - 1} onClick={() => dispatch({ type: 'moveDim', id: d.id, delta: 1 })}>
                          ↓
                        </button>
                        <button type="button" class="icon" aria-label={`Duplicate ${label}`} onClick={() => dispatch({ type: 'duplicateDim', id: d.id })}>
                          ⧉
                        </button>
                        <button type="button" class="icon danger" aria-label={`Delete ${label}`} onClick={() => dispatch({ type: 'removeDim', id: d.id })}>
                          ×
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <div class="chain-foot">
        <button type="button" class="btn primary" onClick={() => dispatch({ type: 'addDim' })}>
          + Add dimension
        </button>
        <p class="nominal-gap">
          Nominal gap <strong data-testid="nominal-gap">{fmt(analysis.nominalGap, u)}</strong> {u}
        </p>
      </div>
    </section>
  );
}
