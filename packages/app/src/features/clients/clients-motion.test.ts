import { describe, expect, it } from 'vitest';
import {
  CLIENTS_EASE,
  CLIENTS_MOTION,
  clientsEndDelay,
  clientsEnterDy,
  clientsReflow,
  clientsScaleDy,
} from './clients-motion';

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
      leave: { fadeMs: 90, scaleMs: 140, scale: 0.96, removeMs: 160 },
    });
  });
  it('reduced motion: nothing travels; arriving rows and the end line fade over 120 ms (shared 10.9)', () => {
    expect(CLIENTS_MOTION.reduced).toEqual({ fadeMs: 120 });
  });
  it("the easings are the prototype's: its script's OUT for fades, the CSS `out` for slides and the leaving scale", () => {
    expect(CLIENTS_EASE).toEqual({
      end: 'scriptOut',
      arrive: 'scriptOut',
      slide: 'out',
      leaveScale: 'out',
    });
  });
  it("an entering row starts where the prototype draws it: 8 px down, less 4% of its distance from the list's top", () => {
    // The file scales a row that is placed by a transform, so the .96 also scales its place (i x row height).
    expect(clientsEnterDy(0, 68)).toBe(8);
    expect(clientsEnterDy(5, 68)).toBeCloseTo(8 - 5 * 68 * 0.04, 6);
    expect(clientsEnterDy(11, 56)).toBeCloseTo(8 - 11 * 56 * 0.04, 6);
  });
  it('an arriving or leaving row at .96 sits 4% of its distance from the top nearer the top, as the prototype draws it', () => {
    expect(clientsScaleDy(0, 68)).toBeCloseTo(0, 6);
    expect(clientsScaleDy(3, 68)).toBeCloseTo(-8.16, 6);
    expect(clientsScaleDy(10, 56)).toBeCloseTo(-22.4, 6);
  });
});

const at = (ids: string[]) => ids.map((id, index) => ({ id, index }));

describe('clientsReflow', () => {
  const before = new Map([
    ['a', 0],
    ['b', 1],
    ['c', 2],
  ]);
  it('a row that stayed slides from its old place; a new one arrives; one that left leaves from its old place', () => {
    expect(clientsReflow(before, at(['c', 'd', 'b']))).toEqual([
      { id: 'a', kind: 'leave', index: 0 },
      { id: 'c', kind: 'slide', rows: 2, offset: 0 },
      { id: 'd', kind: 'arrive' },
      { id: 'b', kind: 'slide', rows: -1, offset: 0 },
    ]);
  });
  it('a row that did not move is left alone, also mid-slide: its running slide ends where it was going', () => {
    expect(clientsReflow(before, at(['a']), new Map([['a', -30]]))).toEqual([
      { id: 'b', kind: 'leave', index: 1 },
      { id: 'c', kind: 'leave', index: 2 },
    ]);
  });
  it('a second change mid-slide retargets the row from where it is now (7.4, interruptions)', () => {
    // c was sliding up to place 0 and is still 41 px short of it; it now goes to place 1.
    expect(clientsReflow(new Map([['c', 0]]), at(['x', 'c']), new Map([['c', 41]]))).toEqual([
      { id: 'x', kind: 'arrive' },
      { id: 'c', kind: 'slide', rows: -1, offset: 41 },
    ]);
  });
});

describe('CLIENTS_STAGE (design.md 7.1 step 5, 7.6, 5.9)', () => {
  it('pins the documented values', async () => {
    const { CLIENTS_STAGE } = await import('./clients-motion');
    expect(CLIENTS_STAGE).toEqual({
      deal: { dy: '46%', scale: 0.94, ms: 440 },
      open: { fadeMs: 240, afterMs: 200 },
      swap: { fadeMs: 240, atMs: 120 },
      dip: { scale: 0.985, at: 0.3, ms: 416 },
      heightMs: 390,
      lightMs: 500,
    });
  });
});

describe('clientsOpenFade: "Open client" shown, and its fade-in delay (5.9, 7.1 step 5, 7.8)', () => {
  const at = { desktop: true, client: true, away: false, move: null, reduced: false } as const;
  it('fades in 200 ms after the card is dealt (the constant, not a literal)', async () => {
    const { CLIENTS_STAGE, clientsOpenFade } = await import('./clients-motion');
    expect(clientsOpenFade(at)).toEqual({ shown: true, delayMs: CLIENTS_STAGE.open.afterMs });
    expect(CLIENTS_STAGE.open.afterMs).toBe(200);
  });
  it('fades in at once as the back move starts, and out at once as an open starts', async () => {
    const { clientsOpenFade } = await import('./clients-motion');
    expect(clientsOpenFade({ ...at, move: 'back' })).toEqual({ shown: true, delayMs: 0 });
    expect(clientsOpenFade({ ...at, move: 'open' })).toEqual({ shown: false, delayMs: 0 });
  });
  it('is hidden with nobody to show, while a page is open, and on the phone; no delay under reduced motion', async () => {
    const { clientsOpenFade } = await import('./clients-motion');
    expect(clientsOpenFade({ ...at, client: false }).shown).toBe(false);
    expect(clientsOpenFade({ ...at, away: true }).shown).toBe(false);
    expect(clientsOpenFade({ ...at, desktop: false }).shown).toBe(false);
    expect(clientsOpenFade({ ...at, reduced: true })).toEqual({ shown: true, delayMs: 0 });
  });
});
