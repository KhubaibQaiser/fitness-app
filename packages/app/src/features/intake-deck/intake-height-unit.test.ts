import { describe, expect, it } from 'vitest';
import { switchHeightUnit } from './intake-height-unit';
import { blankIntake } from './intake-values';

describe('the height unit switch (design 4)', () => {
  it('converts an entered height to feet and inches from the nearest inch, and back to whole centimetres', () => {
    const cm = { ...blankIntake('cm'), heightCm: '165' };
    expect(switchHeightUnit(cm, 'ft_in')).toEqual({
      heightUnit: 'ft_in',
      heightFt: '5',
      heightIn: '5',
    });
    const ft = { ...blankIntake('ft_in'), heightFt: '5', heightIn: '5' };
    expect(switchHeightUnit(ft, 'cm')).toEqual({ heightUnit: 'cm', heightCm: '165' });
  });

  it('only switches the unit when nothing is entered', () => {
    expect(switchHeightUnit(blankIntake('cm'), 'ft_in')).toEqual({ heightUnit: 'ft_in' });
  });
});
