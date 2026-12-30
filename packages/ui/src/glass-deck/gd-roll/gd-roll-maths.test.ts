import { describe, expect, it } from 'vitest';
import {
  firstRollState,
  nextRollState,
  rollDirection,
  rollTravelPx,
  rollWebAnimations,
} from './gd-roll-maths';

describe('rollDirection', () => {
  it('a falling count rolls down, a rising one rolls up', () => {
    expect(rollDirection('9', '8')).toBe(1);
    expect(rollDirection('9', '10')).toBe(-1);
  });
  it('a new word rolls up', () => {
    expect(rollDirection('Newest', 'Oldest')).toBe(-1);
  });
});

describe('nextRollState', () => {
  it('the first value shows with no roll', () => {
    const s = firstRollState('9');
    expect(s).toEqual({ value: '9', previous: null, dir: -1, count: 0 });
    expect(nextRollState(s, '9', true)).toBe(s);
  });
  it('a change rolls from the old value and counts up', () => {
    expect(nextRollState(firstRollState('9'), '10', true)).toEqual({
      value: '10',
      previous: '9',
      dir: -1,
      count: 1,
    });
  });
  it('a value set before the screen is ready appears without a roll', () => {
    const s = nextRollState(firstRollState('0'), '4', false);
    expect(s.previous).toBeNull();
    expect(s.value).toBe('4');
    expect(s.count).toBe(1);
  });
});

describe('roll timing and travel', () => {
  it('web: old out 200 ms IN by 80%, new in 260 ms OUT from the other side', () => {
    const down = rollWebAnimations(1);
    expect(down.out).toMatchObject({ dur: 200, ease: 'cubic-bezier(0.5,0,0.9,0.4)' });
    expect(down.out.keyframes[1]).toEqual({ transform: 'translateY(80%)', opacity: 0 });
    expect(down.in).toMatchObject({ dur: 260, ease: 'cubic-bezier(0.22,1,0.36,1)' });
    expect(down.in.keyframes[0]).toEqual({ transform: 'translateY(-80%)', opacity: 0 });
    expect(rollWebAnimations(-1).out.keyframes[1]).toEqual({
      transform: 'translateY(-80%)',
      opacity: 0,
    });
  });
  it('native travel is 80% of the line height', () => {
    expect(rollTravelPx(1, 40)).toEqual({ out: 32, in: -32 });
    expect(rollTravelPx(-1, 40)).toEqual({ out: -32, in: 32 });
  });
});
