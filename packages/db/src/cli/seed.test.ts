import { spawn } from 'node:child_process';
import { createServer, type AddressInfo, type Server } from 'node:net';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const pkgRoot = path.resolve(import.meta.dirname, '../..');

// Stand-in for Postgres: counts connections and drops each one, so a seed that reaches it fails.
let server: Server;
let connections = 0;
let databaseUrl = '';

beforeEach(async () => {
  connections = 0;
  server = createServer((socket) => {
    connections += 1;
    socket.destroy();
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  databaseUrl = `postgres://seed:seed@127.0.0.1:${(server.address() as AddressInfo).port}/seed`;
});

afterEach(async () => {
  await new Promise<void>((resolve, reject) =>
    server.close((error) => (error ? reject(error) : resolve())),
  );
});

const runSeed = (extraEnv: Record<string, string>, args: string[] = []) =>
  new Promise<{ code: number | null; output: string }>((resolve, reject) => {
    const child = spawn(process.execPath, ['--import', 'tsx', 'src/cli/seed.ts', ...args], {
      cwd: pkgRoot,
      env: { PATH: process.env.PATH, DATABASE_URL: databaseUrl, ...extraEnv },
      timeout: 20_000,
    });
    let output = '';
    child.stdout.on('data', (chunk: Buffer) => (output += chunk.toString()));
    child.stderr.on('data', (chunk: Buffer) => (output += chunk.toString()));
    child.on('error', reject);
    child.on('close', (code) => resolve({ code, output }));
  });

describe('seed CLI coach password', () => {
  it('exits non-zero without PILOT_COACH_PASSWORD and never reaches the database', async () => {
    const { code, output } = await runSeed({});
    expect(code).toBe(1);
    expect(output).toContain('PILOT_COACH_PASSWORD');
    expect(output).toContain('at least 12 characters');
    expect(connections).toBe(0);
  });

  it('refuses a PILOT_COACH_PASSWORD shorter than 12 characters', async () => {
    const { code, output } = await runSeed({ PILOT_COACH_PASSWORD: 'x'.repeat(11) });
    expect(code).toBe(1);
    expect(output).toContain('at least 12 characters');
    expect(connections).toBe(0);
  });

  it('treats an empty PILOT_COACH_PASSWORD_HASH as unset', async () => {
    const { code, output } = await runSeed({ PILOT_COACH_PASSWORD_HASH: '' });
    expect(code).toBe(1);
    expect(output).toContain('PILOT_COACH_PASSWORD');
    expect(connections).toBe(0);
  });

  it('goes on to the database with a 12-character password and never prints it', async () => {
    const password = 'x'.repeat(12);
    const { code, output } = await runSeed({ PILOT_COACH_PASSWORD: password });
    expect(code).not.toBe(0);
    expect(connections).toBeGreaterThan(0);
    expect(output).not.toContain(password);
  });

  it('refuses an extra-clients argument that is not a whole number, before the database', async () => {
    for (const bad of ['abc', '-3', '2.5', '', '1e3', '5001']) {
      const { code, output } = await runSeed({ PILOT_COACH_PASSWORD: 'x'.repeat(12) }, [bad]);
      expect(code).toBe(1);
      expect(output).toContain('usage: seed [extraClients]');
      expect(connections).toBe(0);
    }
  });
});
