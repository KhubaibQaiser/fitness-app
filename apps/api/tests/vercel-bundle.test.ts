import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { describe, expect, it } from 'vitest';

const root = path.resolve(import.meta.dirname, '..');

describe('Vercel bundle (ADR-0016)', () => {
  it('builds a self-contained function that loads without missing modules', () => {
    execFileSync('node', ['scripts/build-vercel.mjs'], { cwd: root, stdio: 'pipe' });
    const fn = path.join(root, '.vercel/output/functions/api.func');
    expect(existsSync(path.join(fn, 'tenants/pilot.json'))).toBe(true);
    const entry = pathToFileURL(path.join(fn, 'index.mjs')).href;
    const script = `process.stdout.write(typeof (await import(${JSON.stringify(entry)})).default)`;
    expect(
      execFileSync('node', ['--input-type=module', '--eval', script], { encoding: 'utf8' }),
    ).toBe('function');
    expect(existsSync(path.join(fn, 'standard-fonts/Helvetica.cjs'))).toBe(true);
    const native = `node_modules/@img/sharp-${process.platform}-${process.arch}`;
    expect(existsSync(path.join(fn, native))).toBe(true);
  }, 60_000);
});
