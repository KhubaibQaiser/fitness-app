import { describe, expect, it } from 'vitest';
import { isSessionHintLive, readSessionHint } from './client';

describe('readSessionHint (ADR-0029 Z3)', () => {
  it('reads the two expiries from among other cookies', () => {
    expect(readSessionHint('brand=x; gymos_hint=1700000900.1702592000; other=1')).toEqual({
      kind: 'session',
      accessExp: 1700000900,
      sessionExp: 1702592000,
    });
    expect(readSessionHint('gymos_hint=1.2')).toEqual({
      kind: 'session',
      accessExp: 1,
      sessionExp: 2,
    });
  });

  it('reads the signed-out marker', () => {
    expect(readSessionHint('gymos_hint=signed-out')).toEqual({ kind: 'signed-out' });
  });

  it('returns null when the cookie is absent or malformed', () => {
    for (const cookie of [
      '',
      'other=1',
      'xgymos_hint=1.2',
      'gymos_hint=',
      'gymos_hint=1',
      'gymos_hint=1.2.3',
      'gymos_hint=a.b',
      'gymos_hint=-1.2',
      'gymos_hint=signed-out-x',
    ]) {
      expect(readSessionHint(cookie), cookie).toBeNull();
    }
  });
});

describe('isSessionHintLive', () => {
  const now = 1_700_000_000_000;
  it('is live only for a session hint whose sessionExp is in the future', () => {
    expect(
      isSessionHintLive({ kind: 'session', accessExp: 0, sessionExp: now / 1000 + 1 }, now),
    ).toBe(true);
    expect(isSessionHintLive({ kind: 'session', accessExp: 0, sessionExp: now / 1000 }, now)).toBe(
      false,
    );
    expect(isSessionHintLive({ kind: 'signed-out' }, now)).toBe(false);
    expect(isSessionHintLive(null, now)).toBe(false);
  });
});
