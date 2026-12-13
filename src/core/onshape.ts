import { MM_PER_IN } from './stack';
import type { Dimension, Units } from './types';

export interface InspectionRow {
  label: string;
  type: string;
  nominal: number;
  /** null when the row has no tolerance or limits in Onshape. */
  plus: number | null;
  minus: number | null;
}

export interface InspectionImport {
  rows: InspectionRow[];
  units: Units | null;
  /** Angles, geometric tolerances and other rows that are not lengths. */
  skipped: number;
}

const NOT_A_LENGTH = /angle|geometric|weld|surface|datum/i;

function splitCsv(text: string, sep: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === sep) {
      row.push(cell);
      cell = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else cell += ch;
  }
  if (cell || row.length) rows.push([...row, cell]);
  return rows.filter((r) => r.some((c) => c.trim()));
}

function numbers(cell: string, decimalComma: boolean): number[] {
  let s = cell.replace(/[−–]/g, '-');
  if (decimalComma) s = s.replace(/(\d),(\d)/g, '$1.$2');
  return [...s.matchAll(/[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/gi)].map((m) => Number(m[0]));
}

function unitOf(cell: string): Units | null {
  if (/\bmm\b/i.test(cell)) return 'mm';
  if (/\bin\b|"/i.test(cell)) return 'in';
  return null;
}

const tidy = (v: number) => Number(v.toPrecision(12));

function tolerance(cell: string, decimalComma: boolean): [number, number] | null {
  const n = numbers(cell, decimalComma);
  if (n.length === 0) return null;
  if (n.length === 1 || cell.includes('±')) return [Math.abs(n[0]), Math.abs(n[0])];
  const plus = n.find((v) => v >= 0) ?? 0;
  const minus = n.find((v) => v < 0) ?? -n[1];
  return [Math.abs(plus), Math.abs(minus)];
}

/** Read the CSV that Onshape's inspection table exports (Export to CSV, Inspection list). */
export function parseInspectionCsv(text: string): InspectionImport {
  const firstLine = text.split(/\r?\n/, 1)[0];
  const sep = (firstLine.match(/;/g)?.length ?? 0) > (firstLine.match(/,/g)?.length ?? 0) ? ';' : ',';
  const table = splitCsv(text.replace(/^\uFEFF/, ''), sep);
  const headerAt = table.findIndex((r) => r.some((c) => /nominal/i.test(c)));
  if (headerAt < 0) throw new Error('No "Nominal value" column. Export the inspection table from Onshape with Export to CSV.');

  const header = table[headerAt].map((c) => c.trim().toLowerCase());
  const col = (re: RegExp) => header.findIndex((c) => re.test(c));
  const cols = {
    item: col(/^(#|no\.?|number|item|id|balloon)$/),
    type: col(/type/),
    nominal: col(/nominal/),
    tolerance: col(/^tolerance/),
    upper: col(/upper/),
    lower: col(/lower/),
  };
  const decimalComma = sep === ';';
  const cell = (r: string[], i: number) => (i >= 0 ? (r[i] ?? '').trim() : '');

  const rows: InspectionRow[] = [];
  let skipped = 0;
  let units: Units | null = null;
  for (const [n, r] of table.slice(headerAt + 1).entries()) {
    const type = cell(r, cols.type) || 'Dimension';
    const nominal = numbers(cell(r, cols.nominal), decimalComma)[0];
    if (NOT_A_LENGTH.test(type) || nominal === undefined) {
      skipped++;
      continue;
    }
    units ??= unitOf(cell(r, cols.nominal)) ?? unitOf(cell(r, cols.upper)) ?? unitOf(cell(r, cols.tolerance));

    const upper = numbers(cell(r, cols.upper), decimalComma)[0];
    const lower = numbers(cell(r, cols.lower), decimalComma)[0];
    const tol: [number, number] | null =
      upper !== undefined && lower !== undefined
        ? [tidy(upper - nominal), tidy(nominal - lower)]
        : tolerance(cell(r, cols.tolerance), decimalComma);

    const item = cell(r, cols.item) || String(n + 1);
    rows.push({ label: `#${item} ${type} ${Math.abs(nominal)}`, type, nominal: Math.abs(nominal), plus: tol?.[0] ?? null, minus: tol?.[1] ?? null });
  }
  return { rows, units, skipped };
}

/** Dimensions for the picked rows, converted to the stack's units. */
export function inspectionDimensions(rows: { row: InspectionRow; direction: 1 | -1 }[], from: Units | null, to: Units): Partial<Dimension>[] {
  const f = from === null || from === to ? 1 : to === 'in' ? 1 / MM_PER_IN : MM_PER_IN;
  return rows.map(({ row, direction }) => ({
    name: row.label,
    nominal: tidy(row.nominal * f),
    plus: tidy((row.plus ?? 0) * f),
    minus: tidy((row.minus ?? 0) * f),
    direction,
    note: 'From the Onshape inspection table',
  }));
}
