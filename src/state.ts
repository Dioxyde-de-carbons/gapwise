import { convertUnits, newDimension, newId, type Dimension, type SpecLimits, type Stack, type Units } from './core';

export type Action =
  | { type: 'replace'; stack: Stack }
  | { type: 'meta'; patch: Partial<Pick<Stack, 'name' | 'description' | 'targetCpk'>> }
  | { type: 'monteCarlo'; patch: Partial<Stack['monteCarlo']> }
  | { type: 'spec'; patch: Partial<SpecLimits> }
  | { type: 'units'; units: Units }
  | { type: 'addDim'; dim?: Partial<Dimension> }
  | { type: 'addDims'; dims: Partial<Dimension>[] }
  | { type: 'updateDim'; id: string; patch: Partial<Dimension> }
  | { type: 'removeDim'; id: string }
  | { type: 'moveDim'; id: string; delta: -1 | 1 }
  | { type: 'duplicateDim'; id: string };

export function reducer(stack: Stack, action: Action): Stack {
  switch (action.type) {
    case 'replace':
      return action.stack;
    case 'meta':
      return { ...stack, ...action.patch };
    case 'monteCarlo':
      return { ...stack, monteCarlo: { ...stack.monteCarlo, ...action.patch } };
    case 'spec':
      return { ...stack, spec: { ...stack.spec, ...action.patch } };
    case 'units':
      return convertUnits(stack, action.units);
    case 'addDim': {
      const base = stack.units === 'in' ? { nominal: 0.5, plus: 0.005, minus: 0.005 } : {};
      const n = stack.dimensions.length + 1;
      return { ...stack, dimensions: [...stack.dimensions, newDimension({ name: `Dimension ${n}`, ...base, ...action.dim })] };
    }
    case 'addDims':
      return { ...stack, dimensions: [...stack.dimensions, ...action.dims.map((d) => newDimension(d))] };
    case 'updateDim':
      return { ...stack, dimensions: stack.dimensions.map((d) => (d.id === action.id ? { ...d, ...action.patch } : d)) };
    case 'removeDim':
      return { ...stack, dimensions: stack.dimensions.filter((d) => d.id !== action.id) };
    case 'duplicateDim': {
      const i = stack.dimensions.findIndex((d) => d.id === action.id);
      if (i < 0) return stack;
      const src = stack.dimensions[i];
      const copy: Dimension = { ...src, id: newId(), name: `${src.name} (copy)` };
      const dims = [...stack.dimensions];
      dims.splice(i + 1, 0, copy);
      return { ...stack, dimensions: dims };
    }
    case 'moveDim': {
      const i = stack.dimensions.findIndex((d) => d.id === action.id);
      const j = i + action.delta;
      if (i < 0 || j < 0 || j >= stack.dimensions.length) return stack;
      const dims = [...stack.dimensions];
      [dims[i], dims[j]] = [dims[j], dims[i]];
      return { ...stack, dimensions: dims };
    }
  }
}
