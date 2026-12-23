import { describe, expect, it, vi } from 'vitest';
import { runtimeOptions } from './client';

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
  it('switches the time limits off on its connection before it is handed out', async () => {
    vi.resetModules();
    const statements: string[] = [];
    const sql = Object.assign(
      (parts: TemplateStringsArray) => {
        statements.push(parts.join('?'));
        return Promise.resolve([]);
      },
      { end: () => Promise.resolve() },
    );
    vi.doMock('postgres', () => ({ default: () => sql }));
    const { createMigrationDb } = await import('./client');
    await createMigrationDb('postgres://x:x@localhost:5432/x');
    expect(statements).toEqual([
      'SET lock_timeout = 0',
      'SET statement_timeout = 0',
      'SET idle_in_transaction_session_timeout = 0',
    ]);
    vi.doUnmock('postgres');
  });
});
