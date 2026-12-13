import type { Units } from './types';

/** Decimals that suit a unit: microns for mm, ten-thousandths for inches. */
export function decimalsFor(units: Units): number {
  return units === 'in' ? 4 : 3;
}

export function fmt(value: number | null | undefined, units: Units, signed = false): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  const d = decimalsFor(units);
  let s = value.toFixed(d);
  if (/^-0\.?0*$/.test(s)) s = s.slice(1);
  return signed && value >= 0 && !s.startsWith('-') ? `+${s}` : s;
}

export function pct(fraction: number, digits = 2): string {
  if (!Number.isFinite(fraction)) return '—';
  return `${(fraction * 100).toFixed(digits)}%`;
}

/** Parts per million out of spec, rounded so small numbers stay readable. */
export function ppm(fractionOut: number): string {
  if (!Number.isFinite(fractionOut)) return '—';
  const v = fractionOut * 1e6;
  if (v === 0) return '0';
  if (v < 0.01) return '<0.01';
  if (v < 10) return v.toFixed(2);
  if (v < 1000) return v.toFixed(0);
  return Math.round(v).toLocaleString('en-US');
}

export function ratio(value: number | null | undefined): string {
  return value === null || value === undefined || !Number.isFinite(value) ? '—' : value.toFixed(2);
}
