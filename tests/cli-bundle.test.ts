import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { EXAMPLES, serializeStack } from '../src/core';

const bin = join(__dirname, '..', 'dist-cli', 'gapwise.mjs');

// Runs the built CLI the way CI users will. Skipped until `npm run build:cli` has run.
describe.skipIf(!existsSync(bin))('built CLI bundle', () => {
  const dir = mkdtempSync(join(tmpdir(), 'gapwise-'));
  const shaft = join(dir, 'shaft.stack.json');
  const lid = join(dir, 'lid.stack.json');
  writeFileSync(shaft, serializeStack(EXAMPLES[1].stack));
  writeFileSync(lid, serializeStack(EXAMPLES[0].stack));

  it('prints its version', () => {
    expect(execFileSync(process.execPath, [bin, '--version'], { encoding: 'utf8' }).trim()).toMatch(/^\d+\.\d+\.\d+$/);
  });
  it('exits 0 for a passing stack and 1 for a failing one', () => {
    expect(spawnSync(process.execPath, [bin, 'check', shaft]).status).toBe(0);
    const r = spawnSync(process.execPath, [bin, 'check', shaft, lid], { encoding: 'utf8' });
    expect(r.status).toBe(1);
    expect(r.stdout).toContain('FAIL');
  });
  it('exits 2 for a missing file', () => {
    const r = spawnSync(process.execPath, [bin, 'check', join(dir, 'nope.json')], { encoding: 'utf8' });
    expect(r.status).toBe(2);
    expect(r.stderr).toContain('Cannot read');
  });
});
