import type { Dimension, Distribution, Stack, Units } from './types';

export const DEFAULT_SAMPLES = 100_000;
export const MM_PER_IN = 25.4;

let counter = 0;
/** Short unique id for a dimension row. */
export function newId(): string {
  counter = (counter + 1) % 1e6;
  return `d${Date.now().toString(36)}${counter.toString(36)}${Math.floor(Math.random() * 1e4).toString(36)}`;
}

export function newDimension(partial: Partial<Dimension> = {}): Dimension {
  return {
    id: newId(),
    name: 'New dimension',
    nominal: 10,
    plus: 0.1,
    minus: 0.1,
    direction: 1,
    distribution: 'normal',
    sigma: 3,
    ...partial,
  };
}

export function newStack(partial: Partial<Stack> = {}): Stack {
  return {
    version: 1,
    name: 'Untitled stack',
    units: 'mm',
    dimensions: [],
    spec: { lower: 0, upper: null },
    monteCarlo: { samples: DEFAULT_SAMPLES, seed: 1 },
    targetCpk: 1.33,
    ...partial,
  };
}

function scale(v: number | null, f: number): number | null {
  return v === null ? null : Number((v * f).toPrecision(12));
}

/** Convert every length in a stack to other units. */
export function convertUnits(stack: Stack, to: Units): Stack {
  if (stack.units === to) return stack;
  const f = to === 'in' ? 1 / MM_PER_IN : MM_PER_IN;
  return {
    ...stack,
    units: to,
    dimensions: stack.dimensions.map((d) => ({
      ...d,
      nominal: scale(d.nominal, f)!,
      plus: scale(d.plus, f)!,
      minus: scale(d.minus, f)!,
    })),
    spec: { lower: scale(stack.spec.lower, f), upper: scale(stack.spec.upper, f) },
  };
}

export interface ValidationIssue {
  path: string;
  message: string;
}

const DISTRIBUTIONS: Distribution[] = ['normal', 'uniform', 'triangular'];

function isNum(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v);
}

/** Check a stack (for example one read from a file) and list everything wrong with it. */
export function validateStack(input: unknown): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const add = (path: string, message: string) => issues.push({ path, message });
  if (typeof input !== 'object' || input === null || Array.isArray(input)) {
    add('', 'must be an object');
    return issues;
  }
  const s = input as Record<string, unknown>;
  if (s.version !== 1) add('version', 'must be 1');
  if (typeof s.name !== 'string') add('name', 'must be text');
  if (s.units !== 'mm' && s.units !== 'in') add('units', 'must be "mm" or "in"');
  if (s.description !== undefined && typeof s.description !== 'string') add('description', 'must be text');
  if (s.targetCpk !== undefined && !(isNum(s.targetCpk) && s.targetCpk > 0)) add('targetCpk', 'must be a positive number');
  const spec = s.spec as Record<string, unknown> | undefined;
  if (typeof spec !== 'object' || spec === null) add('spec', 'must be an object with lower and upper');
  else {
    for (const k of ['lower', 'upper'] as const) {
      if (spec[k] !== null && !isNum(spec[k])) add(`spec.${k}`, 'must be a number or null');
    }
    if (isNum(spec.lower) && isNum(spec.upper) && spec.lower > spec.upper) add('spec', 'lower must not be above upper');
  }
  const mc = s.monteCarlo as Record<string, unknown> | undefined;
  if (typeof mc !== 'object' || mc === null) add('monteCarlo', 'must be an object with samples and seed');
  else {
    if (!(isNum(mc.samples) && Number.isInteger(mc.samples) && mc.samples >= 1)) add('monteCarlo.samples', 'must be a whole number of at least 1');
    if (!(isNum(mc.seed) && Number.isInteger(mc.seed))) add('monteCarlo.seed', 'must be a whole number');
  }
  if (!Array.isArray(s.dimensions)) add('dimensions', 'must be a list');
  else {
    const ids = new Set<string>();
    s.dimensions.forEach((raw, i) => {
      const p = `dimensions[${i}]`;
      if (typeof raw !== 'object' || raw === null) {
        add(p, 'must be an object');
        return;
      }
      const d = raw as Record<string, unknown>;
      if (typeof d.id !== 'string' || d.id === '') add(`${p}.id`, 'must be non-empty text');
      else if (ids.has(d.id)) add(`${p}.id`, 'must be unique');
      else ids.add(d.id);
      if (typeof d.name !== 'string') add(`${p}.name`, 'must be text');
      if (!isNum(d.nominal) || d.nominal < 0) add(`${p}.nominal`, 'must be a number of 0 or more');
      if (!isNum(d.plus)) add(`${p}.plus`, 'must be a number');
      if (!isNum(d.minus)) add(`${p}.minus`, 'must be a number');
      if (isNum(d.plus) && isNum(d.minus) && d.plus + d.minus < 0) add(p, 'upper limit must not be below lower limit');
      if (d.direction !== 1 && d.direction !== -1) add(`${p}.direction`, 'must be 1 or -1');
      if (!DISTRIBUTIONS.includes(d.distribution as Distribution)) add(`${p}.distribution`, 'must be normal, uniform or triangular');
      if (!isNum(d.sigma) || d.sigma <= 0) add(`${p}.sigma`, 'must be a positive number');
      if (d.note !== undefined && typeof d.note !== 'string') add(`${p}.note`, 'must be text');
    });
  }
  return issues;
}

/** Fill in optional fields with defaults so older or hand-written files still load. */
export function normalizeStack(input: unknown): unknown {
  if (typeof input !== 'object' || input === null || Array.isArray(input)) return input;
  const s = { ...(input as Record<string, unknown>) };
  if (s.version === undefined) s.version = 1;
  if (s.name === undefined) s.name = 'Untitled stack';
  if (s.units === undefined) s.units = 'mm';
  if (s.monteCarlo === undefined) s.monteCarlo = { samples: DEFAULT_SAMPLES, seed: 1 };
  if (s.spec === undefined) s.spec = { lower: 0, upper: null };
  else if (typeof s.spec === 'object' && s.spec !== null) {
    const spec = { ...(s.spec as Record<string, unknown>) };
    if (spec.lower === undefined) spec.lower = null;
    if (spec.upper === undefined) spec.upper = null;
    s.spec = spec;
  }
  if (Array.isArray(s.dimensions)) {
    s.dimensions = s.dimensions.map((raw, i) => {
      if (typeof raw !== 'object' || raw === null) return raw;
      const d = { ...(raw as Record<string, unknown>) };
      if (d.id === undefined) d.id = `d${i + 1}`;
      if (d.name === undefined) d.name = `Dimension ${i + 1}`;
      if (d.tolerance !== undefined && d.plus === undefined && d.minus === undefined) {
        d.plus = d.tolerance;
        d.minus = d.tolerance;
        delete d.tolerance;
      }
      if (d.direction === undefined) d.direction = 1;
      if (d.distribution === undefined) d.distribution = 'normal';
      if (d.sigma === undefined) d.sigma = 3;
      return d;
    });
  }
  return s;
}

export class StackError extends Error {
  constructor(public issues: ValidationIssue[]) {
    super(issues.map((i) => (i.path ? `${i.path}: ${i.message}` : i.message)).join('\n'));
    this.name = 'StackError';
  }
}

/** Parse JSON text into a checked stack. Throws StackError with every problem found. */
export function parseStack(text: string): Stack {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch (e) {
    throw new StackError([{ path: '', message: `not valid JSON (${(e as Error).message})` }]);
  }
  const normalized = normalizeStack(raw);
  const issues = validateStack(normalized);
  if (issues.length) throw new StackError(issues);
  return normalized as Stack;
}

export function serializeStack(stack: Stack): string {
  return JSON.stringify(stack, null, 2) + '\n';
}
