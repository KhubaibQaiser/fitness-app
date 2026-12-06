import { describe, expect, it } from 'vitest';
import {
  arriveAnimation,
  flipKeyframes,
  flipTransform,
  flipTranslate,
  hasMoved,
  isArrival,
} from './gd-flip';

const a = { x: 100, y: 50, width: 60, height: 60 };
const b = { x: 40, y: 80, width: 120, height: 120 };

describe('flip maths', () => {
  it('translate is where it was minus where it is', () => {
    expect(flipTranslate(a, b)).toEqual({ x: 60, y: -30 });
  });
  it('transform is centre to centre with the width ratio (the ring flight)', () => {
    expect(flipTransform(a, b)).toEqual({ x: 130 - 100, y: 80 - 140, scale: 0.5 });
  });
  it('hasMoved ignores size alone', () => {
    expect(hasMoved(a, { ...a, width: 90 })).toBe(false);
    expect(hasMoved(a, b)).toBe(true);
  });
  it('a box with no width is an arrival', () => {
    expect(isArrival({ x: 0, y: 0, width: 0, height: 0 })).toBe(true);
    expect(isArrival(a)).toBe(false);
  });
  it('keyframes invert then play to none', () => {
    expect(flipKeyframes(a, b)).toEqual([
      { transform: 'translate(60px,-30px)' },
      { transform: 'none' },
    ]);
    expect(flipKeyframes(a, b, true)[0]).toEqual({ transform: 'translate(30px,-60px) scale(0.5)' });
  });
  it('arrivals fade and scale in from .5 over 300 ms', () => {
    expect(arriveAnimation.keyframes[0]).toEqual({ opacity: 0, transform: 'scale(0.5)' });
    expect(arriveAnimation.dur).toBe(300);
  });
});
