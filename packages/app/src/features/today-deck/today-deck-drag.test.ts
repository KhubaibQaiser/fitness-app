import { describe, expect, it } from 'vitest';
import { DRAG, flingTiming, intentOf, release, rubberBand, tiltDeg } from './today-deck-drag';
import { ignoredKey } from './use-today-keys';

const base = { moved: true, cancelled: false, heldMs: 600, pts: [], canTurn: true, canSkip: true };

describe('the drag (design.md 5.5, 5.6)', () => {
  it('only right and up are free; left and down drag against a rubber band', () => {
    expect(rubberBand(-100, 100)).toEqual({ dx: -100 * DRAG.rubber, dy: 100 * DRAG.rubber });
    expect(rubberBand(50, -50)).toEqual({ dx: 50, dy: -50 });
  });

  it('right past the threshold acts, up past it skips, short of it snaps back', () => {
    expect(release({ ...base, dx: DRAG.thresholdPx, dy: 0 })).toEqual({ kind: 'act' });
    expect(release({ ...base, dx: 0, dy: -DRAG.thresholdPx }).kind).toBe('skip');
    expect(release({ ...base, dx: 40, dy: 0 })).toEqual({ kind: 'snap' });
  });

  it('a lone card cannot be skipped, and a cancelled drag never acts', () => {
    expect(release({ ...base, dx: 0, dy: -200, canSkip: false })).toEqual({ kind: 'snap' });
    expect(release({ ...base, dx: 200, dy: 0, cancelled: true })).toEqual({ kind: 'snap' });
  });

  it('a quick tap turns the card on the phone only', () => {
    const tap = { ...base, moved: false, heldMs: 120, dx: 0, dy: 0 };
    expect(release(tap)).toEqual({ kind: 'turn' });
    expect(release({ ...tap, canTurn: false })).toEqual({ kind: 'snap' });
  });

  it('the fling gives native the same curve as numbers (5.5)', () => {
    expect(flingTiming(400, 0)).toMatchObject({ ms: 300, curve: [0.4, 0, 0.9, 0.6] });
    // Faster than the default average speed: leaves at the finger's speed, linear.
    expect(flingTiming(300, 2)).toEqual({ ms: 150, easing: 'linear', curve: null });
    // Slower: starts at the finger's speed (s = .5) and accelerates.
    expect(flingTiming(300, 0.5)).toEqual({
      ms: 300,
      easing: 'cubic-bezier(.4,0.200,.9,.6)',
      curve: [0.4, 0.2, 0.9, 0.6],
    });
  });

  it('the tilt is capped and leans the other way from below', () => {
    expect(tiltDeg(10_000, false)).toBe(DRAG.tiltMax);
    expect(tiltDeg(32, true)).toBe(-tiltDeg(32, false));
    expect(intentOf(0, 0).kind).toBeNull();
  });
});

describe('the deck keys (design.md 6.2)', () => {
  const ev = (
    over: Partial<Pick<KeyboardEvent, 'altKey' | 'ctrlKey' | 'metaKey'>>,
    tagName = 'DIV',
  ) => ({
    altKey: false,
    ctrlKey: false,
    metaKey: false,
    target: Object.assign(new EventTarget(), { tagName }),
    ...over,
  });

  it('leave fields and shortcuts such as Cmd+K alone', () => {
    expect(ignoredKey(ev({}))).toBe(false);
    expect(ignoredKey(ev({ metaKey: true }))).toBe(true);
    expect(ignoredKey(ev({}, 'INPUT'))).toBe(true);
    expect(ignoredKey(ev({}, 'TEXTAREA'))).toBe(true);
  });
});
