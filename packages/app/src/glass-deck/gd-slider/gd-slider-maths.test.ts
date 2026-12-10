import { describe, expect, it } from 'vitest';
import { gdSliderKey, gdSliderSpot } from './gd-slider-maths';

describe('the labelled slider (shared 9.35)', () => {
  it('places a value along the rail, clamped to the ends', () => {
    expect(gdSliderSpot(2, 0, 4)).toBe(0.5);
    expect(gdSliderSpot(-3, 0, 4)).toBe(0);
    expect(gdSliderSpot(9, 0, 4)).toBe(1);
    expect(gdSliderSpot(5, 5, 5)).toBe(0);
  });

  it('moves 10 by an arrow and 100 by a page key, within the range (Tools 8.2)', () => {
    const steps = { arrow: 10, page: 100 };
    expect(gdSliderKey('ArrowRight', 2000, 1500, 2600, steps)).toBe(2010);
    expect(gdSliderKey('ArrowDown', 2000, 1500, 2600, steps)).toBe(1990);
    expect(gdSliderKey('PageUp', 2550, 1500, 2600, steps)).toBe(2600);
    expect(gdSliderKey('PageDown', 1550, 1500, 2600, steps)).toBe(1500);
    expect(gdSliderKey('Home', 2000, 1500, 2600, steps)).toBe(1500);
    expect(gdSliderKey('End', 2000, 1500, 2600, steps)).toBe(2600);
    expect(gdSliderKey('Tab', 2000, 1500, 2600, steps)).toBeNull();
  });
});
