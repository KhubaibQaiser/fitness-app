import { describe, expect, it } from 'vitest';
import { isSessionHintLive, readSessionHint, SESSION_HINT_COOKIE } from './client';

const H = SESSION_HINT_COOKIE;

describe('readSessionHint (ADR-0029 Z3)', () => {
  it('reads the two expiries from among other cookies', () => {
    expect(readSessionHint(`brand=x; ${H}=1700000900.1702592000; other=1`)).toEqual({
      kind: 'session',
      accessExp: 1700000900,
      sessionExp: 1702592000,
    });
    expect(readSessionHint(`${H}=1.2`)).toEqual({
      kind: 'session',
      accessExp: 1,
      sessionExp: 2,
    });
  });

  it('reads the signed-out marker', () => {
    expect(readSessionHint(`${H}=signed-out`)).toEqual({ kind: 'signed-out' });
  });

  it('returns null when the cookie is absent or malformed', () => {
    for (const cookie of [
      '',
      'other=1',
      `x${H}=1.2`,
      `${H}=`,
      `${H}=1`,
      `${H}=1.2.3`,
      `${H}=a.b`,
      `${H}=-1.2`,
      `${H}=signed-out-x`,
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
