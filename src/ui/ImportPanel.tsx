import { useState } from 'preact/hooks';
import { inspectionDimensions, type InspectionImport, type Units } from '../core';
import type { Action } from '../state';

interface Props {
  name: string;
  data: InspectionImport;
  units: Units;
  dispatch: (a: Action) => void;
  onDone: (message: string | null) => void;
}

export function ImportPanel({ name, data, units, dispatch, onDone }: Props) {
  const [picked, setPicked] = useState(() => data.rows.map((r) => ({ on: r.plus !== null, direction: 1 as 1 | -1 })));
  const count = picked.filter((p) => p.on).length;
  const fromUnits = data.units ?? units;
  const set = (i: number, patch: Partial<(typeof picked)[number]>) => setPicked(picked.map((p, j) => (j === i ? { ...p, ...patch } : p)));

  const add = () => {
    const rows = data.rows.flatMap((row, i) => (picked[i].on ? [{ row, direction: picked[i].direction }] : []));
    dispatch({ type: 'addDims', dims: inspectionDimensions(rows, data.units, units) });
    onDone(`Added ${rows.length} ${rows.length === 1 ? 'dimension' : 'dimensions'} from ${name}. Rename them to match the parts in the chain.`);
  };

  return (
    <section class="panel import" aria-labelledby="import-title">
      <header class="panel-head">
        <h2 id="import-title">Pick dimensions from {name}</h2>
        <p class="hint">
          Tick the dimensions in this gap's chain and set whether each opens or closes the gap.
          {data.units === null ? ` Values are read as ${units}.` : data.units !== units ? ` Values are converted from ${data.units} to ${units}.` : ''}
          {data.skipped > 0 && ` ${data.skipped} angle or geometric ${data.skipped === 1 ? 'row was' : 'rows were'} left out.`}
        </p>
      </header>
      <div class="table-wrap">
        <table class="dims">
          <caption class="sr-only">Dimensions in {name}</caption>
          <thead>
            <tr>
              <th scope="col" class="c-pick">
                <span class="sr-only">Add</span>
              </th>
              <th scope="col" class="c-name">Dimension</th>
              <th scope="col" class="c-dir">Effect</th>
              <th scope="col" class="c-num">Nominal ({fromUnits})</th>
              <th scope="col" class="c-num">+ tol</th>
              <th scope="col" class="c-num">− tol</th>
            </tr>
          </thead>
          <tbody>
            {data.rows.map((r, i) => (
              <tr key={r.label} data-testid="import-row">
                <td class="c-pick">
                  <input type="checkbox" checked={picked[i].on} aria-label={`Add ${r.label}`} onChange={() => set(i, { on: !picked[i].on })} />
                </td>
                <td class="c-name" data-label="Dimension">
                  {r.label}
                  {r.plus === null && <span class="import-note">No tolerance in Onshape. It comes in as ±0.</span>}
                </td>
                <td class="c-dir" data-label="Effect">
                  <button
                    type="button"
                    class={`dir ${picked[i].direction > 0 ? 'opens' : 'closes'}`}
                    aria-label={`${r.label}: ${picked[i].direction > 0 ? 'opens the gap' : 'closes the gap'}. Switch direction`}
                    onClick={() => set(i, { direction: picked[i].direction > 0 ? -1 : 1 })}
                  >
                    <span aria-hidden="true">{picked[i].direction > 0 ? '+' : '−'}</span>
                    <span class="dir-word" aria-hidden="true">{picked[i].direction > 0 ? 'opens' : 'closes'}</span>
                  </button>
                </td>
                <td class="c-num" data-label="Nominal">{r.nominal}</td>
                <td class="c-num" data-label="+ tol">{r.plus ?? '–'}</td>
                <td class="c-num" data-label="− tol">{r.minus ?? '–'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div class="chain-foot">
        <button type="button" class="btn primary" disabled={count === 0} onClick={add}>
          Add {count} {count === 1 ? 'dimension' : 'dimensions'}
        </button>
        <button type="button" class="btn" onClick={() => onDone(null)}>
          Cancel
        </button>
      </div>
    </section>
  );
}
