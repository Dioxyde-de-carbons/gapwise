import { describe, expect, it } from 'vitest';
import { decimalsFor, fmt, pct, ppm, ratio } from '../src/core';

describe('format', () => {
  it('formats lengths per unit', () => {
    expect(decimalsFor('mm')).toBe(3);
    expect(decimalsFor('in')).toBe(4);
    expect(fmt(0.1, 'mm')).toBe('0.100');
    expect(fmt(0.1, 'in')).toBe('0.1000');
    expect(fmt(0.1, 'mm', true)).toBe('+0.100');
    expect(fmt(-0.1, 'mm', true)).toBe('-0.100');
    expect(fmt(-0.0001, 'mm')).toBe('0.000');
    expect(fmt(null, 'mm')).toBe('—');
    expect(fmt(undefined, 'mm')).toBe('—');
    expect(fmt(NaN, 'mm')).toBe('—');
  });
  it('formats percentages, ppm and ratios', () => {
    expect(pct(0.5)).toBe('50.00%');
    expect(pct(0.12345, 1)).toBe('12.3%');
    expect(pct(NaN)).toBe('—');
    expect(ppm(0)).toBe('0');
    expect(ppm(1e-9)).toBe('<0.01');
    expect(ppm(2.5e-6)).toBe('2.50');
    expect(ppm(1.234e-4)).toBe('123');
    expect(ppm(0.0123)).toBe('12,300');
    expect(ppm(NaN)).toBe('—');
    expect(ratio(1.333)).toBe('1.33');
    expect(ratio(null)).toBe('—');
    expect(ratio(Infinity)).toBe('—');
  });
});
