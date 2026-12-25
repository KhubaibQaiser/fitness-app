import { describe, expect, it } from 'vitest';
import { heightInUnit, lengthInUnit, weightInUnit } from './typed-units';

describe('a typed number in another unit', () => {
  it('converts a weight there and back', () => {
    expect(weightInUnit('80', 'kg', 'lb')).toBe('176.4');
    expect(weightInUnit('176.4', 'lb', 'kg')).toBe('80');
    expect(weightInUnit('80', 'kg', 'lb', 3)).toBe('176.37');
  });

  it('converts a circumference', () => {
    expect(lengthInUnit('91', 'cm', 'in')).toBe('35.8');
    expect(lengthInUnit('35.8', 'in', 'cm')).toBe('90.9');
  });

  it('keeps text that is not a number, and a number whose unit is the same', () => {
    expect(weightInUnit('', 'kg', 'lb')).toBe('');
    expect(weightInUnit('8o', 'kg', 'lb')).toBe('8o');
    expect(weightInUnit('80.55', 'kg', 'kg')).toBe('80.55');
  });

  it('converts a height there and back', () => {
    const typed = { cm: '', ft: '6', inches: '2' };
    expect(heightInUnit(typed, 'ft_in', 'cm')).toEqual({ cm: '188', ft: '', inches: '' });
    expect(heightInUnit({ cm: '188', ft: '', inches: '' }, 'cm', 'ft_in')).toEqual(typed);
    expect(heightInUnit({ cm: '182.8', ft: '', inches: '' }, 'cm', 'ft_in')).toEqual({
      cm: '',
      ft: '6',
      inches: '0',
    });
  });

  it('leaves a height empty when there is none to convert', () => {
    const none = { cm: '', ft: '', inches: '' };
    expect(heightInUnit(none, 'cm', 'ft_in')).toEqual(none);
  });
});
