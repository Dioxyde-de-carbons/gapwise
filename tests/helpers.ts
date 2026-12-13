import { newStack, type Dimension, type Stack } from '../src/core';

let n = 0;
export function dim(p: Partial<Dimension> = {}): Dimension {
  n++;
  return { id: `t${n}`, name: `D${n}`, nominal: 10, plus: 0.1, minus: 0.1, direction: 1, distribution: 'normal', sigma: 3, ...p };
}

export function stackOf(dims: Partial<Dimension>[], p: Partial<Stack> = {}): Stack {
  return newStack({ name: 'Test', dimensions: dims.map((d) => dim(d)), spec: { lower: null, upper: null }, ...p });
}
