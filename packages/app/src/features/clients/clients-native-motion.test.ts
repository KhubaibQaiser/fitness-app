import { describe, expect, it } from 'vitest';
import { clientsNativePhase, type ClientsNativePhase } from './clients-native-motion';

const none: ClientsNativePhase = { key: null, kind: 'none', ids: new Set() };

describe('native Clients motion phase (design.md 7.1, 7.4)', () => {
  it('before the first answer nothing plays', () => {
    expect(
      clientsNativePhase(none, null, {
        first: [],
        before: new Set(),
        now: [],
        reduced: false,
        replay: false,
      }),
    ).toBe(none);
  });

  it('the first answer: the first 16 rows enter; reduced motion has no entrance', () => {
    const first = Array.from({ length: 16 }, (_, i) => `c${i}`);
    const p = clientsNativePhase(none, 'a', {
      first,
      before: new Set(),
      now: first,
      reduced: false,
      replay: false,
    });
    expect(p).toEqual({ key: 'a', kind: 'enter', ids: new Set(first) });
    expect(
      clientsNativePhase(none, 'a', {
        first,
        before: new Set(),
        now: first,
        reduced: true,
        replay: false,
      }).ids.size,
    ).toBe(0);
  });

  it('a new answer: only rows that were not drawn before arrive, reduced motion or not', () => {
    const was: ClientsNativePhase = { key: 'a', kind: 'enter', ids: new Set() };
    const p = clientsNativePhase(was, 'b', {
      first: [],
      before: new Set(['c1', 'c2']),
      now: ['c2', 'c3'],
      reduced: true,
      replay: false,
    });
    expect(p).toEqual({ key: 'b', kind: 'reflow', ids: new Set(['c3']) });
  });

  it('the same answer keeps its phase, so rows that mount later by scrolling still wait their turn once', () => {
    const was: ClientsNativePhase = { key: 'a', kind: 'enter', ids: new Set(['c1']) };
    expect(
      clientsNativePhase(was, 'a', {
        first: [],
        before: new Set(),
        now: [],
        reduced: false,
        replay: false,
      }),
    ).toBe(was);
  });

  it('the tab coming back into view plays the entrance again, as the web route mounting does (O423)', () => {
    const was: ClientsNativePhase = { key: 'a', kind: 'reflow', ids: new Set() };
    const p = clientsNativePhase(was, 'a', {
      first: ['c1', 'c2'],
      before: new Set(['c1', 'c2']),
      now: ['c1', 'c2'],
      reduced: false,
      replay: true,
    });
    expect(p).toEqual({ key: 'a', kind: 'enter', ids: new Set(['c1', 'c2']) });
    expect(
      clientsNativePhase(was, 'a', {
        first: ['c1'],
        before: new Set(),
        now: [],
        reduced: true,
        replay: true,
      }).ids.size,
    ).toBe(0);
  });

  it('a replay plays only on the first rows still drawn, so rows scrolled in later never play (never on a scroll-in)', () => {
    const was: ClientsNativePhase = { key: 'a', kind: 'reflow', ids: new Set() };
    const p = clientsNativePhase(was, 'a', {
      first: ['c1', 'c2', 'c3'],
      before: new Set(),
      now: ['c3', 'c40'],
      reduced: false,
      replay: true,
    });
    expect(p.ids).toEqual(new Set(['c3']));
  });
});
