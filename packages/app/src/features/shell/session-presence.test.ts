import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SESSION_HINT_COOKIE } from '@gymos/contracts';

const values = new Map<string, string>();
const platform = { isWeb: true };
vi.mock('@gymos/platform', () => ({
  get isWeb() {
    return platform.isWeb;
  },
  storage: {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => void values.set(key, value),
    removeItem: (key: string) => void values.delete(key),
    keys: () => [...values.keys()],
  },
}));

const live = () => `${SESSION_HINT_COOKIE}=1.${Math.floor(Date.now() / 1000) + 3600}`;

const load = async () => {
  vi.resetModules();
  return import('./session-presence');
};

beforeEach(() => {
  values.clear();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('session presence (ADR-0029 Z2)', () => {
  it('on web follows the hint cookie, not the stored gymos.authOk flag', async () => {
    platform.isWeb = true;
    const doc = { cookie: '' };
    vi.stubGlobal('document', doc);
    const presence = await load();
    values.set(presence.AUTH_HINT_KEY, '1');

    expect(presence.getSessionPresence()).toBe(false);
    doc.cookie = live();
    expect(presence.getSessionPresence()).toBe(true);
    doc.cookie = `${SESSION_HINT_COOKIE}=signed-out`;
    expect(presence.getSessionPresence()).toBe(false);
  });

  it('on web a sign-out marks this page signed out until the next sign-in, and notifies', async () => {
    platform.isWeb = true;
    vi.stubGlobal('document', { cookie: live() });
    const presence = await load();
    const listener = vi.fn();
    presence.subscribeSessionPresence(listener);

    presence.setSessionPresence(false);
    expect(presence.getSessionPresence()).toBe(false);
    presence.setSessionPresence(true);
    expect(presence.getSessionPresence()).toBe(true);
    expect(listener).toHaveBeenCalledTimes(2);
    expect(values.size).toBe(0);
  });

  it.each([true, false])(
    'clears what the coach left before it notifies (web: %s)',
    async (isWeb) => {
      platform.isWeb = isWeb;
      vi.stubGlobal('document', { cookie: live() });
      const presence = await load();
      const left = { 'gymos.clients.counts.v1': '{}', 'gymos.palette.recentClients:h:u': '[]' };
      for (const [key, value] of Object.entries(left)) values.set(key, value);
      presence.setSessionPresence(true);
      expect([...values.keys()]).toEqual(expect.arrayContaining(Object.keys(left)));
      let seen: string[] | null = null;
      presence.subscribeSessionPresence(() => {
        seen = [...values.keys()];
      });
      presence.setSessionPresence(false);
      expect(seen).toEqual([]);
    },
  );

  it('native keeps the stored flag', async () => {
    platform.isWeb = false;
    const presence = await load();

    expect(presence.getSessionPresence()).toBe(false);
    presence.setSessionPresence(true);
    expect(values.get(presence.AUTH_HINT_KEY)).toBe('1');
    expect(presence.getSessionPresence()).toBe(true);
    presence.setSessionPresence(false);
    expect(presence.getSessionPresence()).toBe(false);
  });
});
