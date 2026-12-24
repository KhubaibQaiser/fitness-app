import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { expect, it } from 'vitest';

it.each(['migrate', 'seed'])('%s logs a connection error by name and code', (name) => {
  const { status, stdout, stderr } = spawnSync(
    process.execPath,
    ['--import', 'tsx', `src/cli/${name}.ts`],
    {
      cwd: path.resolve(import.meta.dirname, '../..'),
      env: {
        PATH: process.env.PATH,
        DATABASE_URL: 'not an address',
        PILOT_COACH_PASSWORD: 'x'.repeat(12),
      },
      encoding: 'utf8',
      timeout: 20_000,
    },
  );
  expect(status).toBe(1);
  expect(stderr).toContain('failed');
  expect(stderr).toContain("{ name: 'TypeError', code: 'ERR_INVALID_URL' }");
  expect(stdout + stderr).not.toContain('not an address');
});
