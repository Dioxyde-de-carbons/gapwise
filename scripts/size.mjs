// Fails the build when the shipped app grows past its budget (gzip bytes).
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';

const BUDGET = { js: 40_000, css: 8_000, total: 60_000 };
const dir = 'dist/assets';
let js = 0;
let css = 0;
for (const f of readdirSync(dir)) {
  const p = join(dir, f);
  if (!statSync(p).isFile()) continue;
  const gz = gzipSync(readFileSync(p)).length;
  if (f.endsWith('.js')) js += gz;
  if (f.endsWith('.css')) css += gz;
  console.log(`${f.padEnd(40)} ${String(gz).padStart(7)} B gzip`);
}
const total = js + css;
console.log(`\nJS ${js} B (budget ${BUDGET.js}), CSS ${css} B (budget ${BUDGET.css}), total ${total} B (budget ${BUDGET.total})`);
const over = [js > BUDGET.js && 'JS', css > BUDGET.css && 'CSS', total > BUDGET.total && 'total'].filter(Boolean);
if (over.length) {
  console.error(`Over budget: ${over.join(', ')}`);
  process.exit(1);
}
