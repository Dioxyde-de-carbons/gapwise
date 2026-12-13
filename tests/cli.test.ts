import { describe, expect, it } from 'vitest';
import { checkStack, HELP, parseArgs, run, type Io } from '../cli/main';
import { EXAMPLES, serializeStack } from '../src/core';

function io(files: Record<string, string> = {}) {
  const out: string[] = [];
  const err: string[] = [];
  const x: Io = {
    readFile: (p) => {
      if (!(p in files)) throw new Error(`ENOENT: no such file '${p}'`);
      return files[p];
    },
    out: (t) => out.push(t),
    err: (t) => err.push(t),
  };
  return { io: x, out: () => out.join(''), err: () => err.join('') };
}

const files = {
  'lid.json': serializeStack(EXAMPLES[0].stack),
  'shaft.json': serializeStack(EXAMPLES[1].stack),
  'bad.json': '{"units":"cm"}',
  'broken.json': '{',
};

describe('cli', () => {
  it('prints help and version', () => {
    const a = io();
    expect(run(['--help'], a.io)).toBe(0);
    expect(a.out()).toBe(HELP);
    const b = io();
    expect(run([], b.io)).toBe(2);
    const c = io();
    expect(run(['--version'], c.io, '1.2.3')).toBe(0);
    expect(c.out()).toBe('1.2.3\n');
  });

  it('passes a good stack and fails a bad one', () => {
    const a = io(files);
    expect(run(['check', 'shaft.json'], a.io)).toBe(0);
    expect(a.out()).toContain('PASS  Gear shaft end play (shaft.json)');
    const b = io(files);
    expect(run(['check', 'lid.json', 'shaft.json'], b.io)).toBe(1);
    expect(b.out()).toContain('FAIL  3D-printed box lid');
    expect(b.out()).toContain('RSS Cpk 1.06 is below 1.33');
  });

  it('supports methods, limits and JSON output', () => {
    const a = io(files);
    expect(run(['check', 'shaft.json', '--method', 'all', '--samples', '20000', '--seed', '5', '--json'], a.io)).toBe(0);
    const res = JSON.parse(a.out());
    expect(res[0].monteCarlo.samples).toBe(20000);
    expect(res[0].pass).toBe(true);
    const b = io(files);
    expect(run(['check', 'lid.json', '--min-cpk', '1'], b.io)).toBe(0);
    const c = io(files);
    expect(run(['check', 'lid.json', '--min-cpk', '1', '--max-ppm', '100'], c.io)).toBe(1);
    expect(c.out()).toContain('ppm out of spec is above the 100 ppm limit');
    const d = io(files);
    expect(run(['check', 'lid.json', '--method', 'wc'], d.io)).toBe(1);
    expect(d.out()).toContain('worst case is outside');
    const e = io(files);
    expect(run(['check', 'lid.json', '--method', 'mc', '--samples', '5000'], e.io)).toBe(1);
    expect(e.out()).toContain('Monte Carlo Cpk');
    const f = io(files);
    expect(run(['check', 'lid.json', '--method', 'mc', '--min-cpk', '0.5', '--max-ppm', '1', '--samples', '5000'], f.io)).toBe(1);
  });

  it('prints a markdown report', () => {
    const a = io(files);
    expect(run(['report', 'shaft.json'], a.io)).toBe(0);
    expect(a.out()).toContain('# Tolerance stack: Gear shaft end play');
    const b = io(files);
    expect(run(['report', 'shaft.json', 'lid.json'], b.io)).toBe(2);
    const c = io(files);
    expect(run(['report', 'bad.json'], c.io)).toBe(2);
  });

  it('reports usage and file errors with exit code 2', () => {
    const cases: [string[], RegExp][] = [
      [['frob'], /Unknown command "frob"/],
      [['check'], /Give at least one stack file/],
      [['check', 'x.json', '--method', 'nope'], /--method must be/],
      [['check', 'x.json', '--min-cpk'], /--min-cpk needs a number/],
      [['check', 'x.json', '--max-ppm', 'abc'], /--max-ppm needs a number/],
      [['check', 'x.json', '--wat'], /Unknown option --wat/],
      [['check', 'missing.json'], /Cannot read missing.json: ENOENT/],
      [['check', 'bad.json'], /bad.json is not a valid stack:\n {2}units: must be "mm" or "in"/],
      [['check', 'broken.json'], /not valid JSON/],
    ];
    for (const [args, re] of cases) {
      const a = io(files);
      expect(run(args, a.io)).toBe(2);
      expect(a.err()).toMatch(re);
    }
  });

  it('parses arguments', () => {
    expect(parseArgs(['a', '--json', 'b'])).toEqual({ files: ['a', 'b'], opts: { method: 'rss', json: true } });
    expect(parseArgs(['--samples', '12.7']).opts.samples).toBe(12);
  });

  it('checks without a target Cpk in the file', () => {
    const s = { ...EXAMPLES[1].stack, targetCpk: undefined };
    expect(checkStack('x', s, { method: 'rss', json: false }).pass).toBe(true);
  });
});
