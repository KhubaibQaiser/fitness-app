import { describe, expect, it } from 'vitest';
import { pathLength } from './path-length';

describe('pathLength', () => {
  it('sums straight segments, absolute and relative', () => {
    expect(pathLength('M0 0 L3 4')).toBe(5);
    expect(pathLength('M0 0 L3 4 L3 10')).toBe(11);
    expect(pathLength('m10 10 l3 4 l0 6')).toBe(11);
    expect(pathLength('M0 0 H10 V5 h-10 v-5')).toBe(30);
  });

  it('treats pairs after a moveto as linetos, and closes back to the start', () => {
    expect(pathLength('M0 0 3 4')).toBe(5);
    expect(pathLength('M0 0 L10 0 L10 10 Z')).toBeCloseTo(20 + Math.SQRT2 * 10, 6);
  });

  it('reads compact number syntax', () => {
    expect(pathLength('M0,0L-3-4')).toBe(5);
    expect(pathLength('M0 0L.6.8')).toBeCloseTo(1, 6);
    expect(pathLength('M0 0 L3e1 4e1')).toBe(50);
  });

  it('measures curves closely', () => {
    // A quarter circle of radius 100 as one cubic is 157.08 long.
    const k = 55.2285;
    expect(pathLength(`M100 0 C100 ${k} ${k} 100 0 100`)).toBeCloseTo(157.08, 0);
    // A straight-line quadratic is exactly its chord.
    expect(pathLength('M0 0 Q5 0 10 0')).toBeCloseTo(10, 6);
    // S reflects the last cubic control; T the last quadratic one.
    expect(pathLength('M0 0 C0 10 10 10 10 0 S20 -10 20 0')).toBeCloseTo(
      2 * pathLength('M0 0 C0 10 10 10 10 0'),
      6,
    );
    expect(pathLength('M0 0 Q5 5 10 0 T20 0')).toBeCloseTo(2 * pathLength('M0 0 Q5 5 10 0'), 6);
  });

  it('measures the demo and chart-style paths', () => {
    expect(pathLength('M6 17 L13 24 L28 8')).toBeCloseTo(Math.hypot(7, 7) + Math.hypot(15, 16), 6);
    expect(pathLength('M2 30 C 30 2, 50 2, 78 30 S 126 58, 154 30')).toBeGreaterThan(152);
  });

  it('fails loudly on what it cannot measure', () => {
    expect(() => pathLength('M0 0 A5 5 0 0 1 10 0')).toThrow(/"A" is not supported/);
    expect(() => pathLength('M0 0 L5')).toThrow(/missing a number/);
    expect(() => pathLength('M0 0 Z 5 5')).toThrow(/no command/);
    expect(() => pathLength('5 5')).toThrow(/no command/);
  });

  it('is zero for an empty path', () => {
    expect(pathLength('')).toBe(0);
  });
});
