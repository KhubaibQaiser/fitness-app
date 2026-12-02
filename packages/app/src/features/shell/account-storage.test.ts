import { beforeEach, describe, expect, it, vi } from 'vitest';
import { accountKey, clearAccountStorage } from './account-storage';
import { pushRecent, readRecentClients, rememberClient } from './recent-clients';

const values = new Map<string, string>();
vi.mock('@gymos/platform', () => ({
  storage: {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => void values.set(key, value),
    removeItem: (key: string) => void values.delete(key),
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
    expect(accountKey('gymos.inbox.seenUnread', 'coach-a')).toBe(
      'gymos.inbox.seenUnread:https://api.test:coach-a',
    );
  });

  it("clears the account's entries at sign-out and leaves others", () => {
    rememberClient('coach-a', ana);
    rememberClient('coach-b', ben);
    values.set(accountKey('gymos.inbox.seenUnread', 'coach-a'), '3');
    clearAccountStorage('coach-a');
    expect(readRecentClients('coach-a')).toEqual([]);
    expect(values.has(accountKey('gymos.inbox.seenUnread', 'coach-a'))).toBe(false);
    expect(readRecentClients('coach-b')).toEqual([ben]);
  });

  it('fails loudly on a damaged list', () => {
    values.set(accountKey('gymos.palette.recentClients', 'coach-a'), '{"x":1}');
    expect(() => readRecentClients('coach-a')).toThrow(/recent clients/);
  });
});
