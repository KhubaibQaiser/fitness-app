import { describe, expect, it, vi } from 'vitest';

vi.mock('../shell/session-presence', () => ({ getSessionPresence: () => true }));

const { vitalsChangeOf } = await import('./vitals-save');

const sent = (clientId: string, entry: string, weight = '77') => ({
  clientId,
  now: { body: {}, known: new Set<string>() },
  kept: { typed: { entry, values: { weight } }, tried: null, alert: null },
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
