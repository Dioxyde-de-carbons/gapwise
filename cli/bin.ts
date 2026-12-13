import { readFileSync } from 'node:fs';
import { run } from './main';

declare const __VERSION__: string;

const code = run(process.argv.slice(2), {
  readFile: (p) => readFileSync(p, 'utf8'),
  out: (t) => process.stdout.write(t),
  err: (t) => process.stderr.write(t),
}, typeof __VERSION__ === 'string' ? __VERSION__ : '0.0.0');
process.exitCode = code;
