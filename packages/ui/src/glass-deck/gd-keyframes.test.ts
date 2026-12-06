import { describe, expect, it } from 'vitest';
import { interpolateStops, segmentDurations } from './gd-keyframes';

describe('segmentDurations (CSS keyframes: the curve per segment)', () => {
  it('the token pop, 1.16 at 35% of 420 ms, runs 147 up and 273 down', () => {
    expect(segmentDurations(420, [0, 0.35, 1]).map(Math.round)).toEqual([147, 273]);
  });
  it('offsets must run 0 to 1', () => {
    expect(() => segmentDurations(420, [0.1, 1])).toThrow();
    expect(() => segmentDurations(420, [0, 0.5])).toThrow();
  });
});

describe('interpolateStops (Web Animations: the curve once, straight lines between keyframes)', () => {
  it('maps progress through the keyframes', () => {
    expect(interpolateStops(0.5, [0, 1], [0, 10])).toBe(5);
    expect(interpolateStops(0.7, [0, 0.7, 1], [0, 0, 1])).toBe(0);
    expect(interpolateStops(0.85, [0, 0.7, 1], [0, 0, 1])).toBeCloseTo(0.5);
  });
  it('extends the end lines when the curve overshoots', () => {
    expect(interpolateStops(1.1, [0, 1], [0, 10])).toBeCloseTo(11);
    expect(interpolateStops(-0.1, [0, 1], [0, 10])).toBeCloseTo(-1);
  });
  it('needs one value per offset', () => {
    expect(() => interpolateStops(0.5, [0, 1], [0])).toThrow();
  });
});
