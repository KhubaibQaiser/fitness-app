import { createServer, type AddressInfo } from 'node:net';
import { describe, expect, it, vi } from 'vitest';
import { createMigrationDb, runtimeOptions } from './client';

describe('runtimeOptions', () => {
  it('leaves prepared statements at the driver default when unset (VM path)', () => {
    expect(runtimeOptions(4)).not.toHaveProperty('prepare');
    expect(runtimeOptions(4).max).toBe(4);
  });

  it('turns prepared statements off for transaction-mode poolers (Vercel path)', () => {
    expect(runtimeOptions(1, { prepare: false })).toMatchObject({ max: 1, prepare: false });
  });
});

describe('createDb', () => {
  it('passes the runtime options through to postgres.js', async () => {
    vi.resetModules();
    const postgres = vi.fn(() =>
      Object.assign(() => undefined, {
        end: () => Promise.resolve(),
        options: { parsers: {}, serializers: {} },
      }),
    );
    vi.doMock('postgres', () => ({ default: postgres }));
    const { createDb } = await import('./client');
    createDb('postgres://x:x@localhost:5432/x', 1, { prepare: false });
    expect(postgres).toHaveBeenCalledWith(
      'postgres://x:x@localhost:5432/x',
      expect.objectContaining({ max: 1, prepare: false }),
    );
    vi.doUnmock('postgres');
  });
});

describe('createMigrationDb', () => {
  it('asks for a connection without time limits when it connects', async () => {
    let settings: string[] = [];
    const server = createServer((socket) => {
      socket.once('data', (message) => {
        settings = message.toString().split('\0');
        const refusal = Buffer.from('SFATAL\0C28000\0Mrefused\0\0');
        const header = Buffer.alloc(5, 'E');
        header.writeInt32BE(refusal.length + 4, 1);
        socket.end(Buffer.concat([header, refusal]));
      });
    });
    await new Promise<void>((listening) => server.listen(0, '127.0.0.1', listening));
    const { port } = server.address() as AddressInfo;
    const { sql, close } = createMigrationDb(`postgres://x:x@127.0.0.1:${port}/x`);
    try {
      await expect(sql`select 1`).rejects.toThrow('refused');
      for (const limit of [
        'lock_timeout',
        'statement_timeout',
        'idle_in_transaction_session_timeout',
      ]) {
        expect(settings).toContain(limit);
        expect(settings[settings.indexOf(limit) + 1]).toBe('0');
      }
    } finally {
      await close();
      server.close();
    }
  });
});
