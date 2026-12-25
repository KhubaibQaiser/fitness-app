import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('../shell/session-presence', () => ({ getSessionPresence: () => true }));

const { api } = await import('@gymos/contracts');
const { vitalsPayload, EMPTY_VITALS } = await import('./vitals-form-fields');
const { vitalsWhen } = await import('./vitals-form-date');
const { vitalsChangeOf, vitalsHeld } = await import('./vitals-save');

const sent = (clientId: string, entry: string, weight = '77') => ({
  clientId,
  now: { body: {}, known: new Set<string>() },
  kept: { typed: { entry, values: { weight } }, tried: null, alert: null },
});

describe('a first send that arrives late, and a second one', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('give one reading, because both carry the same key', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const readings = new Map<string, unknown>();
    const posts: { key: string; body: unknown }[] = [];
    const json = (body: unknown) =>
      new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json' } });
    vi.stubGlobal('fetch', (_url: string, init: RequestInit) => {
      if (init.method === 'GET') return Promise.resolve(json({ items: [] }));
      const key = new Headers(init.headers).get('idempotency-key');
      if (key === null) throw new Error('sent without a key');
      posts.push({ key, body: init.body });
      if (posts.length === 1) return Promise.reject(new TypeError('Failed to fetch'));
      for (const late of posts) if (!readings.has(late.key)) readings.set(late.key, late.body);
      return Promise.resolve(json({}));
    });
    const units = { weight: 'kg', length: 'cm' } as const;
    const values = { ...EMPTY_VITALS, weight: '77.4' };
    const day = '2026-12-25';
    const first = { day, at: '2026-12-25T08:00:00.000Z' };
    const kept = {
      typed: { entry: 'a', values, day, pressed: first, units },
      tried: null,
      alert: null,
      isDropped: false,
    };
    const calls = {
      record: (body: Record<string, number | string>) => api.vitals.record('c1', body),
      onFile: async () => (await api.vitals.list('c1')).items,
    };
    const press = (at: string, before: typeof first | null) =>
      vitalsHeld.send(calls, {
        clientId: 'c1',
        at: null,
        kept,
        now: {
          body: vitalsPayload(values, units, vitalsWhen(day, { day, at }, before).when),
          known: new Set<string>(),
        },
        isHere: () => true,
        isWanted: () => true,
        onOut: () => undefined,
      });
    await expect(press(first.at, null)).rejects.toThrow();
    await press('2026-12-25T08:20:00.000Z', first);
    expect(posts).toHaveLength(2);
    expect(readings.size).toBe(1);
  });
});

describe('which entry a vitals save is about', () => {
  it('stays the same when the entry is corrected', () => {
    expect(vitalsChangeOf(sent('c1', 'a', '77'))).toBe(vitalsChangeOf(sent('c1', 'a', '78')));
  });

  it('differs for another entry and for another client', () => {
    const texts = [sent('c1', 'a'), sent('c1', 'b'), sent('c2', 'a')].map(vitalsChangeOf);
    expect(new Set(texts).size).toBe(3);
  });

  it('refuses a save without its entry', () => {
    expect(() => vitalsChangeOf({ weightKg: 77 })).toThrow('Vitals were sent without their entry');
  });
});
