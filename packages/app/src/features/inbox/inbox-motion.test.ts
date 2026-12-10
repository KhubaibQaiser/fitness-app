import { describe, expect, it } from 'vitest';
import {
  inboxLeaveAfter,
  inboxMarkDelay,
  inboxSwipePull,
  inboxSwipeSeat,
  inboxSwipeStart,
} from './inbox-motion';

describe('mark all timing (7.5)', () => {
  it('staggers rows 28 ms apart, the 16th and later together', () => {
    expect([0, 1, 15, 16, 40].map(inboxMarkDelay)).toEqual([0, 28, 420, 420, 420]);
  });
  it('leaves 240 ms after the last row starts; reduced motion 120 ms', () => {
    expect(inboxLeaveAfter(1, false)).toBe(240);
    expect(inboxLeaveAfter(4, false)).toBe(240 + 3 * 28);
    expect(inboxLeaveAfter(50, false)).toBe(240 + 15 * 28);
    expect(inboxLeaveAfter(4, true)).toBe(120);
  });
});

describe('swipe (shared 9.28)', () => {
  it('decides between a swipe and a scroll after the dead zone', () => {
    expect(inboxSwipeStart(-5, 0)).toBe('wait');
    expect(inboxSwipeStart(-10, 4)).toBe('swipe');
    expect(inboxSwipeStart(-6, 9)).toBe('scroll');
    expect(inboxSwipeStart(-10, 9)).toBe('wait');
    expect(inboxSwipeStart(-12, 11)).toBe('wait');
    expect(inboxSwipeStart(12, 0)).toBe('wait');
  });
  it('follows 1 to 1 after 8 px, a third as fast past 96', () => {
    expect(inboxSwipePull(-4)).toBe(0);
    expect(inboxSwipePull(10)).toBe(0);
    expect(inboxSwipePull(-58)).toBe(50);
    expect(inboxSwipePull(-104)).toBe(96);
    expect(inboxSwipePull(-134)).toBeCloseTo(105);
  });
  it('shows the seat from 28, whole at 56, armed from 72', () => {
    expect(inboxSwipeSeat(20)).toEqual({ opacity: 0, scale: 0.6, armed: false });
    expect(inboxSwipeSeat(42).opacity).toBeCloseTo(0.5);
    expect(inboxSwipeSeat(56).opacity).toBe(1);
    expect(inboxSwipeSeat(71).armed).toBe(false);
    expect(inboxSwipeSeat(72)).toEqual({ opacity: 1, scale: 1, armed: true });
  });
});
