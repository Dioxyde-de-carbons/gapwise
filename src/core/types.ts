export type Distribution = 'normal' | 'uniform' | 'triangular';
export type Units = 'mm' | 'in';
export type Direction = 1 | -1;

/** One link in the tolerance chain. */
export interface Dimension {
  id: string;
  name: string;
  /** Nominal size, always written as a positive length. */
  nominal: number;
  /** Upper deviation: the largest the part may be is nominal + plus. */
  plus: number;
  /** Lower deviation: the smallest the part may be is nominal - minus. */
  minus: number;
  /** +1 when this length opens the gap, -1 when it closes it. */
  direction: Direction;
  distribution: Distribution;
  /** For normal distributions: how many standard deviations the half tolerance spans (3 by default). */
  sigma: number;
  note?: string;
}

export interface SpecLimits {
  /** Smallest acceptable gap, or null for no lower limit. */
  lower: number | null;
  /** Largest acceptable gap, or null for no upper limit. */
  upper: number | null;
}

export interface MonteCarloSettings {
  samples: number;
  seed: number;
}

export interface Stack {
  version: 1;
  name: string;
  units: Units;
  description?: string;
  dimensions: Dimension[];
  spec: SpecLimits;
  monteCarlo: MonteCarloSettings;
  /** Target process capability used for suggestions (1.33 by default). */
  targetCpk?: number;
}

export interface DimensionStats {
  id: string;
  name: string;
  direction: Direction;
  /** Centre of the tolerance band. */
  mid: number;
  /** Half width of the tolerance band. */
  half: number;
  /** Standard deviation implied by the distribution. */
  sd: number;
  /** Share of the gap variance, 0..1. */
  contribution: number;
}

export interface MethodResult {
  mean: number;
  min: number;
  max: number;
  /** Fraction of assemblies predicted inside the spec limits, 0..1. */
  yield: number;
  pass: boolean;
}

export interface Analysis {
  nominalGap: number;
  mean: number;
  sd: number;
  worstCase: MethodResult;
  rss: MethodResult & { cp: number | null; cpk: number | null };
  dims: DimensionStats[];
}

export interface Histogram {
  start: number;
  width: number;
  counts: number[];
}

export interface MonteCarloResult {
  samples: number;
  mean: number;
  sd: number;
  min: number;
  max: number;
  below: number;
  above: number;
  yield: number;
  ppm: number;
  pass: boolean;
  percentiles: { p001: number; p01: number; p50: number; p99: number; p999: number };
  histogram: Histogram;
  cpk: number | null;
}
