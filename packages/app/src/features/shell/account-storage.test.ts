import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CLIENTS_COUNTS_KEY } from '../clients/clients-kept';
import { accountKey, clearAccountStorage } from './account-storage';
import { pushRecent, readRecentClients, rememberClient } from './recent-clients';

const values = new Map<string, string>();
vi.mock('@gymos/platform', () => ({
  storage: {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => void values.set(key, value),
    removeItem: (key: string) => void values.delete(key),
    keys: () => [...values.keys()],
  },
}));
vi.mock('@gymos/contracts', () => ({
  getApiClientConfig: () => ({ baseUrl: 'https://api.test' }),
}));

const ana = { id: 'c1', name: 'Ana' };
const ben = { id: 'c2', name: 'Ben' };

describe('per-account storage', () => {
  beforeEach(() => values.clear());

  it('keeps recent clients newest first, once each, five at most', () => {
    expect(pushRecent([ana, ben], ana)).toEqual([ana, ben]);
    expect(pushRecent([ana], ben)).toEqual([ben, ana]);
    const many = [1, 2, 3, 4, 5].map((n) => ({ id: `x${n}`, name: `X${n}` }));
    expect(pushRecent(many, ana)).toHaveLength(5);
  });

  it("doesn't show one account's recent clients to the next", () => {
    rememberClient('coach-a', ana);
    expect(readRecentClients('coach-a')).toEqual([ana]);
    expect(readRecentClients('coach-b')).toEqual([]);
  });

  it('keys by the tenant host and the user', () => {
    expect(accountKey('gymos.palette.recentClients', 'coach-a')).toBe(
      'gymos.palette.recentClients:https://api.test:coach-a',
    );
  });

  it("clears every coach's recent clients and the kept counts, and nothing else", () => {
    values.set('gymos.rememberedEmail', 'coach@example.com');
    values.set('gymos.device.example', 'kept');
    rememberClient('coach-a', ana);
    rememberClient('coach-b', ben);
    values.set(CLIENTS_COUNTS_KEY, '{"all":4,"attention":1,"new":1,"onTrack":2}');
    clearAccountStorage();
    expect([...values]).toEqual([
      ['gymos.rememberedEmail', 'coach@example.com'],
      ['gymos.device.example', 'kept'],
    ]);
  });

  it.each([[{ id: 1, name: 'Ana' }], [{ id: 'c1', name: 1 }], [{ id: 'c1' }]])(
    'rejects a stored recent row without both string fields',
    (row) => {
      values.set(accountKey('gymos.palette.recentClients', 'coach-a'), JSON.stringify([row]));
      expect(() => readRecentClients('coach-a')).toThrow(/recent clients/);
    },
  );

  it('fails loudly on a damaged list', () => {
    values.set(accountKey('gymos.palette.recentClients', 'coach-a'), '{"x":1}');
    expect(() => readRecentClients('coach-a')).toThrow(/recent clients/);
  });
});
