import { analyze, monteCarlo, markdownReport, parseStack, StackError, fmt, ppm, ratio, type Stack } from '../src/core/index';

export interface Io {
  readFile(path: string): string;
  out(text: string): void;
  err(text: string): void;
}

export const HELP = `gapwise: tolerance stack-up checks for your terminal and CI

Usage:
  gapwise check <stack.json>... [options]   Analyse stacks; exit 1 if any fails
  gapwise report <stack.json>               Print a Markdown report
  gapwise --help | --version

Options for check:
  --method <wc|rss|mc|all>   Which method must pass (default: rss)
  --min-cpk <n>              Override the stack's target Cpk
  --max-ppm <n>              Also fail when more than n parts per million are out of spec
  --samples <n>              Monte Carlo samples (default: from the file)
  --seed <n>                 Monte Carlo seed (default: from the file)
  --json                     Print results as JSON
`;

interface CheckOptions {
  method: 'wc' | 'rss' | 'mc' | 'all';
  minCpk?: number;
  maxPpm?: number;
  samples?: number;
  seed?: number;
  json: boolean;
}

function num(flag: string, value: string | undefined): number {
  const n = Number(value);
  if (value === undefined || value === '' || !Number.isFinite(n)) throw new Error(`${flag} needs a number`);
  return n;
}

export function parseArgs(args: string[]): { files: string[]; opts: CheckOptions } {
  const files: string[] = [];
  const opts: CheckOptions = { method: 'rss', json: false };
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    switch (a) {
      case '--method': {
        const m = args[++i];
        if (m !== 'wc' && m !== 'rss' && m !== 'mc' && m !== 'all') throw new Error('--method must be wc, rss, mc or all');
        opts.method = m;
        break;
      }
      case '--min-cpk':
        opts.minCpk = num(a, args[++i]);
        break;
      case '--max-ppm':
        opts.maxPpm = num(a, args[++i]);
        break;
      case '--samples':
        opts.samples = Math.floor(num(a, args[++i]));
        break;
      case '--seed':
        opts.seed = Math.floor(num(a, args[++i]));
        break;
      case '--json':
        opts.json = true;
        break;
      default:
        if (a.startsWith('--')) throw new Error(`Unknown option ${a}`);
        files.push(a);
    }
  }
  return { files, opts };
}

interface CheckResult {
  file: string;
  name: string;
  pass: boolean;
  reasons: string[];
  worstCase: { min: number; max: number; pass: boolean };
  rss: { min: number; max: number; cpk: number | null; ppm: number; pass: boolean };
  monteCarlo?: { min: number; max: number; cpk: number | null; ppm: number; pass: boolean; samples: number };
}

export function checkStack(file: string, stack: Stack, opts: CheckOptions): CheckResult {
  const s: Stack = {
    ...stack,
    targetCpk: opts.minCpk ?? stack.targetCpk ?? 1.33,
    monteCarlo: { samples: opts.samples ?? stack.monteCarlo.samples, seed: opts.seed ?? stack.monteCarlo.seed },
  };
  const a = analyze(s);
  const reasons: string[] = [];
  const rssPpm = (1 - a.rss.yield) * 1e6;
  const res: CheckResult = {
    file,
    name: s.name,
    pass: true,
    reasons,
    worstCase: { min: a.worstCase.min, max: a.worstCase.max, pass: a.worstCase.pass },
    rss: { min: a.rss.min, max: a.rss.max, cpk: a.rss.cpk, ppm: rssPpm, pass: a.rss.pass },
  };
  const wantMc = opts.method === 'mc' || opts.method === 'all';
  if (wantMc) {
    const mc = monteCarlo(s);
    res.monteCarlo = { min: mc.min, max: mc.max, cpk: mc.cpk, ppm: mc.ppm, pass: mc.pass, samples: mc.samples };
  }
  if ((opts.method === 'wc' || opts.method === 'all') && !a.worstCase.pass) reasons.push('worst case is outside the gap limits');
  if ((opts.method === 'rss' || opts.method === 'all') && !a.rss.pass) reasons.push(`RSS Cpk ${ratio(a.rss.cpk)} is below ${ratio(s.targetCpk)}`);
  if (wantMc && res.monteCarlo && !res.monteCarlo.pass) reasons.push(`Monte Carlo Cpk ${ratio(res.monteCarlo.cpk)} is below ${ratio(s.targetCpk)}`);
  if (opts.maxPpm !== undefined) {
    const p = wantMc && res.monteCarlo ? res.monteCarlo.ppm : rssPpm;
    if (p > opts.maxPpm) reasons.push(`${p.toFixed(1)} ppm out of spec is above the ${opts.maxPpm} ppm limit`);
  }
  res.pass = reasons.length === 0;
  return res;
}

function line(r: CheckResult, units: Stack['units']): string {
  const mark = r.pass ? 'PASS' : 'FAIL';
  const parts = [
    `${mark}  ${r.name} (${r.file})`,
    `      worst case ${fmt(r.worstCase.min, units)} to ${fmt(r.worstCase.max, units)} ${units}`,
    `      RSS ±3σ    ${fmt(r.rss.min, units)} to ${fmt(r.rss.max, units)} ${units}, Cpk ${ratio(r.rss.cpk)}, ${ppm(r.rss.ppm / 1e6)} ppm out`,
  ];
  if (r.monteCarlo) {
    parts.push(`      Monte Carlo ${fmt(r.monteCarlo.min, units)} to ${fmt(r.monteCarlo.max, units)} ${units}, Cpk ${ratio(r.monteCarlo.cpk)}, ${ppm(r.monteCarlo.ppm / 1e6)} ppm out`);
  }
  for (const reason of r.reasons) parts.push(`      - ${reason}`);
  return parts.join('\n');
}

/** Run the CLI and return the exit code: 0 pass, 1 a stack failed, 2 usage or file error. */
export function run(argv: string[], io: Io, version = '0.0.0'): number {
  const [cmd, ...rest] = argv;
  if (!cmd || cmd === '--help' || cmd === '-h' || cmd === 'help') {
    io.out(HELP);
    return cmd ? 0 : 2;
  }
  if (cmd === '--version' || cmd === '-v') {
    io.out(version + '\n');
    return 0;
  }
  if (cmd !== 'check' && cmd !== 'report') {
    io.err(`Unknown command "${cmd}".\n\n${HELP}`);
    return 2;
  }
  let parsed;
  try {
    parsed = parseArgs(rest);
  } catch (e) {
    io.err(`${(e as Error).message}\n`);
    return 2;
  }
  if (parsed.files.length === 0) {
    io.err(`Give at least one stack file.\n\n${HELP}`);
    return 2;
  }
  const load = (file: string): Stack | null => {
    try {
      return parseStack(io.readFile(file));
    } catch (e) {
      if (e instanceof StackError) io.err(`${file} is not a valid stack:\n${e.message.replace(/^/gm, '  ')}\n`);
      else io.err(`Cannot read ${file}: ${(e as Error).message}\n`);
      return null;
    }
  };
  if (cmd === 'report') {
    if (parsed.files.length > 1) {
      io.err('report takes one file.\n');
      return 2;
    }
    const s = load(parsed.files[0]);
    if (!s) return 2;
    io.out(markdownReport(s));
    return 0;
  }
  const results: CheckResult[] = [];
  const units: Stack['units'][] = [];
  for (const f of parsed.files) {
    const s = load(f);
    if (!s) return 2;
    results.push(checkStack(f, s, parsed.opts));
    units.push(s.units);
  }
  if (parsed.opts.json) io.out(JSON.stringify(results, null, 2) + '\n');
  else io.out(results.map((r, i) => line(r, units[i])).join('\n\n') + '\n');
  return results.every((r) => r.pass) ? 0 : 1;
}
