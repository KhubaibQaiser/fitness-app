import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { bundleForNode } from '../scripts/bundle.mjs';

let dir: string;

beforeAll(() => {
  dir = mkdtempSync(path.join(tmpdir(), 'bundle-names-'));
});
afterAll(() => rmSync(dir, { recursive: true, force: true }));

it('names an error by its own class in a deployed-style bundle', async () => {
  const outfile = path.join(dir, 'index.mjs');
  await bundleForNode(path.join(import.meta.dirname, 'bundle-names.entry.ts'), outfile);
  const script = `
    const bundle = await import(${JSON.stringify(pathToFileURL(outfile).href)});
    console.error = (line) => process.stdout.write(line);
    bundle.logFailedQuery();
  `;
  const line = execFileSync('node', ['--input-type=module', '--eval', script], {
    encoding: 'utf8',
  });
  expect(JSON.parse(line)).toMatchObject({ errors: [{ name: 'DrizzleQueryError' }] });
}, 60_000);
