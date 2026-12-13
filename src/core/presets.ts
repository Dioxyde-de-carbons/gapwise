export type IsoClass = 'f' | 'm' | 'c' | 'v';

/** ISO 2768-1 general tolerances for linear dimensions, in mm. Upper bound of each size range (inclusive). */
const ISO_RANGES = [3, 6, 30, 120, 400, 1000, 2000, 4000];
const ISO_TABLE: Record<IsoClass, (number | null)[]> = {
  f: [0.05, 0.05, 0.1, 0.15, 0.2, 0.3, 0.5, null],
  m: [0.1, 0.1, 0.2, 0.3, 0.5, 0.8, 1.2, 2],
  c: [0.2, 0.3, 0.5, 0.8, 1.2, 2, 3, 4],
  v: [null, 0.5, 1, 1.5, 2.5, 4, 6, 8],
};

export const ISO_CLASS_NAMES: Record<IsoClass, string> = {
  f: 'fine',
  m: 'medium',
  c: 'coarse',
  v: 'very coarse',
};

/**
 * Plus/minus general tolerance for a nominal size under ISO 2768-1, in mm.
 * Returns null where the standard gives no value (below 0.5 mm, above 4000 mm, or a dash in the table).
 */
export function iso2768(nominalMm: number, cls: IsoClass): number | null {
  const size = Math.abs(nominalMm);
  if (!(size >= 0.5) || size > 4000) return null;
  const idx = ISO_RANGES.findIndex((upper) => size <= upper);
  return ISO_TABLE[cls][idx] ?? null;
}

export interface ProcessPreset {
  id: string;
  label: string;
  /** Plus/minus in mm. */
  tolerance: number;
  distribution: 'normal' | 'uniform';
}

/** Rule-of-thumb starting values. Real numbers depend on the machine and the shop. */
export const PROCESS_PRESETS: ProcessPreset[] = [
  { id: 'fdm', label: 'FDM 3D print', tolerance: 0.2, distribution: 'normal' },
  { id: 'sla', label: 'Resin (SLA) print', tolerance: 0.1, distribution: 'normal' },
  { id: 'sls', label: 'SLS / MJF print', tolerance: 0.15, distribution: 'normal' },
  { id: 'cnc', label: 'CNC machined', tolerance: 0.05, distribution: 'normal' },
  { id: 'laser', label: 'Laser cut', tolerance: 0.1, distribution: 'normal' },
  { id: 'sheet', label: 'Sheet metal bend', tolerance: 0.25, distribution: 'normal' },
  { id: 'molded', label: 'Injection molded', tolerance: 0.1, distribution: 'normal' },
  { id: 'cots', label: 'Bought part (datasheet)', tolerance: 0.05, distribution: 'uniform' },
];
