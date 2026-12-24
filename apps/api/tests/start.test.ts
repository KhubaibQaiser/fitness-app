import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { expect, it } from 'vitest';

it.each([
  ['index', 'API failed to start'],
  ['cli/export-gold-narratives', 'Export failed'],
])('%s logs a connection error by name and code', (name, title) => {
  const { status, stdout, stderr } = spawnSync(
    process.execPath,
    ['--import', 'tsx', `src/${name}.ts`],
    {
      cwd: path.resolve(import.meta.dirname, '..'),
      env: {
        PATH: process.env.PATH,
        DATABASE_URL: 'not an address',
        JWT_ACCESS_SECRET: 'x'.repeat(32),
        TENANT_MANIFEST_PATH: 'unused',
      },
      encoding: 'utf8',
      timeout: 20_000,
    },
  );
  expect(status).toBe(1);
  expect(stderr).toContain(title);
  expect(stderr).toContain("{ name: 'TypeError', code: 'ERR_INVALID_URL' }");
  expect(stdout + stderr).not.toContain('not an address');
});
