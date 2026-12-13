import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { inspectionDimensions, parseInspectionCsv } from '../src/core';

// Written to match the columns in Onshape's inspection table help page, not exported from Onshape.
const sample = readFileSync('tests/fixtures/onshape-inspection.csv', 'utf8');

describe('parseInspectionCsv', () => {
  it('reads lengths and leaves angles and geometric rows out', () => {
    const { rows, units, skipped } = parseInspectionCsv(sample);
    expect(units).toBe('mm');
    expect(skipped).toBe(2);
    expect(rows.map((r) => r.label)).toEqual(['#1 Distance 40.3', '#2 Distance 12', '#3 Diameter 8', '#6 Distance 27.8']);
    expect(rows[0]).toMatchObject({ nominal: 40.3, plus: 0.05, minus: 0.05 });
    expect(rows[1]).toMatchObject({ plus: 0.1, minus: 0 });
    expect(rows[3]).toMatchObject({ plus: null, minus: null });
  });

  it('falls back to the tolerance column', () => {
    const csv = 'Type,Nominal value,Tolerance\nDistance,1.25 in,+0.005 -0.002\nRadius,R0.5,±0.01\nDistance,2,0.003';
    const { rows, units } = parseInspectionCsv(csv);
    expect(units).toBe('in');
    expect(rows.map((r) => [r.plus, r.minus])).toEqual([[0.005, 0.002], [0.01, 0.01], [0.003, 0.003]]);
  });

  it('handles quotes, semicolons, decimal commas, a BOM and an item column', () => {
    const csv = '﻿"#";"Type";"Nominal value";"Upper limit";"Lower limit"\r\n"A3";"Distance";"10,5 mm";"10,6";"10,45"\r\n';
    const { rows } = parseInspectionCsv(csv);
    expect(rows).toEqual([{ label: '#A3 Distance 10.5', type: 'Distance', nominal: 10.5, plus: 0.1, minus: 0.05 }]);
  });

  it('reads quoted commas and unicode minus signs', () => {
    const csv = 'Type,Nominal value,Tolerance\n"Distance, outer",5,"+0.1 −0.2"';
    expect(parseInspectionCsv(csv).rows[0]).toMatchObject({ type: 'Distance, outer', plus: 0.1, minus: 0.2 });
  });

  it('refuses files without a nominal column', () => {
    expect(() => parseInspectionCsv('a,b\n1,2')).toThrow(/Nominal value/);
  });
});

describe('inspectionDimensions', () => {
  const row = { label: '#1 Distance 25.4', type: 'Distance', nominal: 25.4, plus: 0.254, minus: null };
  it('converts units and sets direction', () => {
    const [d] = inspectionDimensions([{ row, direction: -1 }], 'mm', 'in');
    expect(d).toMatchObject({ name: '#1 Distance 25.4', nominal: 1, plus: 0.01, minus: 0, direction: -1 });
  });
  it('keeps values when units match or are unknown', () => {
    expect(inspectionDimensions([{ row, direction: 1 }], null, 'in')[0].nominal).toBe(25.4);
    expect(inspectionDimensions([{ row, direction: 1 }], 'in', 'mm')[0].nominal).toBe(645.16);
  });
});
