import type { Stack } from './types';
import { DEFAULT_SAMPLES } from './stack';

export interface Example {
  id: string;
  title: string;
  stack: Stack;
}

export const EXAMPLES: Example[] = [
  {
    id: 'printed-lid',
    title: '3D-printed box lid (maker)',
    stack: {
      version: 1,
      name: '3D-printed box lid',
      units: 'mm',
      description: 'Will a printed lid slide into a printed box? Clearance across the opening.',
      dimensions: [
        { id: 'box', name: 'Box opening width', nominal: 60, plus: 0.2, minus: 0.2, direction: 1, distribution: 'normal', sigma: 3, note: 'FDM, PLA' },
        { id: 'lid', name: 'Lid lip width', nominal: 59.6, plus: 0.2, minus: 0.2, direction: -1, distribution: 'normal', sigma: 3, note: 'FDM, PLA' },
      ],
      spec: { lower: 0.1, upper: 0.7 },
      monteCarlo: { samples: DEFAULT_SAMPLES, seed: 1 },
      targetCpk: 1.33,
    },
  },
  {
    id: 'shaft',
    title: 'Gear shaft end play (machined)',
    stack: {
      version: 1,
      name: 'Gear shaft end play',
      units: 'mm',
      description: 'Axial gap between the gear hub and the retaining ring on a stepped shaft.',
      dimensions: [
        { id: 'shaft', name: 'Shoulder to ring groove', nominal: 40.3, plus: 0.05, minus: 0.05, direction: 1, distribution: 'normal', sigma: 3, note: 'Turned' },
        { id: 'bearing', name: 'Bearing width', nominal: 12, plus: 0, minus: 0.12, direction: -1, distribution: 'uniform', sigma: 3, note: 'Catalogue part' },
        { id: 'spacer', name: 'Spacer', nominal: 8, plus: 0.05, minus: 0.05, direction: -1, distribution: 'normal', sigma: 3 },
        { id: 'gear', name: 'Gear hub length', nominal: 20, plus: 0.08, minus: 0.08, direction: -1, distribution: 'normal', sigma: 3 },
      ],
      spec: { lower: 0.05, upper: 0.6 },
      monteCarlo: { samples: DEFAULT_SAMPLES, seed: 1 },
      targetCpk: 1.33,
    },
  },
  {
    id: 'pcb',
    title: 'PCB in an enclosure (electronics)',
    stack: {
      version: 1,
      name: 'PCB in enclosure',
      units: 'mm',
      description: 'Room left around a board that slides into rails of a molded case.',
      dimensions: [
        { id: 'case', name: 'Case inner length', nominal: 100, plus: 0.15, minus: 0.15, direction: 1, distribution: 'normal', sigma: 3, note: 'Injection molded' },
        { id: 'pcb', name: 'PCB length', nominal: 98.5, plus: 0.2, minus: 0.2, direction: -1, distribution: 'normal', sigma: 3, note: 'Routed outline' },
        { id: 'jack', name: 'Jack overhang', nominal: 0.6, plus: 0.1, minus: 0.1, direction: -1, distribution: 'uniform', sigma: 3, note: 'Placement' },
      ],
      spec: { lower: 0.3, upper: 1.8 },
      monteCarlo: { samples: DEFAULT_SAMPLES, seed: 1 },
      targetCpk: 1.33,
    },
  },
];
