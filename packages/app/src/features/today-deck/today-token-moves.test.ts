import { describe, expect, it } from 'vitest';
import { MORE_KEY, riseDelay, tokenEntrance, tokenMoves } from './today-token-moves';
import { centredScroll, ringBox } from './use-token-row';

describe('token motion (design.md 5.1 item 4, today.html renderRail)', () => {
  it('rises 28 ms apart in markup order; "+N" last, at index x 28', () => {
    const order = ['a', 'b', 'c', MORE_KEY];
    expect(order.map((id) => riseDelay(order, id))).toEqual([0, 28, 56, 84]);
  });

  it('on a filter change a kept token slides from its old place, a new one grows in', () => {
    const before = new Map([
      ['a', { x: 16, y: 12 }],
      ['b', { x: 72, y: 12 }],
    ]);
    const after = new Map([
      ['b', { x: 16, y: 12 }],
      ['c', { x: 72, y: 12 }],
      ['a', { x: 128, y: 12 }],
    ]);
    expect(tokenMoves(before, after)).toEqual([
      { id: 'b', kind: 'move', dx: 56, dy: 0 },
      { id: 'c', kind: 'appear' },
      { id: 'a', kind: 'move', dx: -112, dy: 0 },
    ]);
    expect(tokenMoves(after, after).every((m) => m.kind === 'stay')).toBe(true);
  });

  it('grows tokens that join or rejoin the visible row after the entrance', () => {
    const entered = tokenEntrance({ wave: 0, rising: new Set() }, 1, ['a', 'b', MORE_KEY]);
    expect([...entered.rising]).toEqual(['a', 'b', MORE_KEY]);
    const filtered = tokenEntrance(entered, 1, ['b', 'c']);
    const restored = tokenEntrance(filtered, 1, ['a', 'b', 'c', MORE_KEY]);
    expect([...restored.rising]).toEqual(['b']);
    expect([...tokenEntrance(restored, 2, ['a', 'b', 'c']).rising]).toEqual(['a', 'b', 'c']);
  });
});

describe('the phone token row (3.4)', () => {
  it('the ring sits 6 px outside the token at its index', () => {
    expect(ringBox(0)).toEqual({ x: 10, top: 6, size: 56 });
    expect(ringBox(2)).toEqual({ x: 122, top: 6, size: 56 });
  });

  it('scrolls the current token to the middle, never before the start', () => {
    expect(centredScroll(0, 390)).toBe(0);
    expect(centredScroll(5, 390)).toBe(16 + 5 * 56 - 195 + 22);
  });
});
