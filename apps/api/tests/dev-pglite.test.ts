import { spawn } from 'node:child_process';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const root = path.resolve(import.meta.dirname, '..');

// A process that starts serving never exits on its own; the timeout makes that a failure.
const startInMemoryApi = (extraEnv: Record<string, string>) =>
  new Promise<{ code: number | null; output: string }>((resolve, reject) => {
    const child = spawn(process.execPath, ['--import', 'tsx', 'src/dev-pglite.ts'], {
      cwd: root,
      env: { PATH: process.env.PATH, ...extraEnv },
      timeout: 30_000,
    });
    let output = '';
    child.stdout.on('data', (chunk: Buffer) => (output += chunk.toString()));
    child.stderr.on('data', (chunk: Buffer) => (output += chunk.toString()));
    child.on('error', reject);
    child.on('close', (code) => resolve({ code, output }));
  });

describe('in-memory API coach password', () => {
  it('exits at start without PILOT_COACH_PASSWORD, before migrating or serving', async () => {
    const { code, output } = await startInMemoryApi({});
    expect(code).toBe(1);
    expect(output).toContain('PILOT_COACH_PASSWORD');
    expect(output).toContain('at least 12 characters');
    expect(output).not.toContain('seeded');
  });

  it('refuses a PILOT_COACH_PASSWORD shorter than 12 characters', async () => {
    const { code, output } = await startInMemoryApi({ PILOT_COACH_PASSWORD: 'x'.repeat(11) });
    expect(code).toBe(1);
    expect(output).toContain('at least 12 characters');
    expect(output).not.toContain('seeded');
  });
});

describe('in-memory API extra clients', () => {
  it('exits at start on an invalid SEED_EXTRA_CLIENTS, before migrating or serving', async () => {
    const { code, output } = await startInMemoryApi({
      PILOT_COACH_PASSWORD: 'x'.repeat(12),
      SEED_EXTRA_CLIENTS: 'abc',
    });
    expect(code).toBe(1);
    expect(output).toContain('SEED_EXTRA_CLIENTS is invalid: got "abc"');
    expect(output).not.toContain('seeded');
  });
});
