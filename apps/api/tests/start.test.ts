import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { expect, it } from 'vitest';

it('logs a connection error at the start by name and code', () => {
  const { status, stdout, stderr } = spawnSync(
    process.execPath,
    ['--import', 'tsx', 'src/index.ts'],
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
  expect(stderr).toContain('API failed to start');
  expect(stderr).toContain("{ name: 'TypeError', code: 'ERR_INVALID_URL' }");
  expect(stdout + stderr).not.toContain('not an address');
});
