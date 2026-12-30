import { describe, expect, it } from 'vitest';
import { gdSliderFill, gdSliderStep, gdSliderValueAt } from './gd-slider-touch';

describe('the native slider touch maths (shared 9.35)', () => {
  it('reads the value under a touch along the rail, 14 in from each end', () => {
    // 330 wide: the rail runs from 14 to 316 (302 long).
    expect(gdSliderValueAt(14, 330, 1000, 3000)).toBe(1000);
    expect(gdSliderValueAt(316, 330, 1000, 3000)).toBe(3000);
    expect(gdSliderValueAt(165, 330, 1000, 3000)).toBe(2000);
    expect(gdSliderValueAt(0, 330, 1000, 3000)).toBe(1000);
    expect(gdSliderValueAt(400, 330, 1000, 3000)).toBe(3000);
  });

  it('gives whole values, as a range input with step 1', () => {
    expect(Number.isInteger(gdSliderValueAt(100.3, 330, 0, 7))).toBe(true);
  });

  it('takes the low end before it has a width or with an empty range', () => {
    expect(gdSliderValueAt(50, 0, 5, 9)).toBe(5);
    expect(gdSliderValueAt(50, 330, 5, 5)).toBe(5);
  });

  it('steps by the given amount, kept in range', () => {
    expect(gdSliderStep(1990, 1000, 2000, 10)).toBe(2000);
    expect(gdSliderStep(1995, 1000, 2000, 10)).toBe(2000);
    expect(gdSliderStep(1005, 1000, 2000, -10)).toBe(1000);
    expect(gdSliderStep(1500, 1000, 2000, -10)).toBe(1490);
  });

  it('fills between the start value and the knob, either side', () => {
    expect(gdSliderFill(1500, 2000, 1000, 3000)).toEqual({ start: 0.25, size: 0.25 });
    expect(gdSliderFill(2500, 2000, 1000, 3000)).toEqual({ start: 0.5, size: 0.25 });
    expect(gdSliderFill(3, 0, 0, 4)).toEqual({ start: 0, size: 0.75 });
  });
});
