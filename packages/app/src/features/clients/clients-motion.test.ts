import { describe, expect, it } from 'vitest';
import { CLIENTS_MOTION, clientsEndDelay, clientsReflow } from './clients-motion';

describe('the motion values of the roster (design.md 7.1, 7.4)', () => {
  it('the entrance: 16 rows, 28 ms apart, from 8 px down at .96', () => {
    expect(CLIENTS_MOTION.enter).toEqual({ rows: 16, stepMs: 28, dy: 8, scale: 0.96 });
  });
  it('the end line waits min(16, rows) x 28 + 120 ms, then fades over 240', () => {
    expect(clientsEndDelay(12)).toBe(456);
    expect(clientsEndDelay(300)).toBe(568);
    expect(CLIENTS_MOTION.end.fadeMs).toBe(240);
    expect(CLIENTS_MOTION.searchWaitMs).toBe(250);
    expect(CLIENTS_MOTION.announceAfterMs).toBe(600);
    expect(CLIENTS_MOTION.slowAnswer).toEqual({ afterMs: 400, opacity: 0.5 });
  });
  it('the re-flow: 70 ms in, stayers slide 240 ms, arrivals fade 260 ms from .96', () => {
    expect(CLIENTS_MOTION.reflow).toEqual({
      waitMs: 70,
      slideMs: 240,
      arriveMs: 260,
      arriveScale: 0.96,
      endMs: 420,
      endHidden: 0.6,
    });
  });
});

const at = (ids: string[]) => ids.map((id, index) => ({ id, index }));

describe('clientsReflow', () => {
  it('a row that stayed slides from its old place; a new one arrives; one that did not move is left alone', () => {
    const before = new Map([
      ['a', 0],
      ['b', 1],
      ['c', 2],
    ]);
    expect(clientsReflow(before, at(['c', 'd', 'b']))).toEqual([
      { id: 'c', kind: 'slide', rows: 2 },
      { id: 'd', kind: 'arrive' },
      { id: 'b', kind: 'slide', rows: -1 },
    ]);
    expect(clientsReflow(before, at(['a']))).toEqual([]);
  });
});
