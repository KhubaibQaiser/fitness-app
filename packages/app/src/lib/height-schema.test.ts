import { describe, expect, it } from 'vitest';
import { readHeight } from './height-schema';

const ftIn = (feet: string, inches: string) => readHeight('ft_in', { cm: '', feet, inches });
const cm = (typed: string) => readHeight('cm', { cm: typed, feet: '', inches: '' });

describe('a height typed in feet and inches', () => {
  it('reads both parts as centimetres, with empty inches as 0', () => {
    expect(ftIn('5', '9')).toEqual({ cm: 175.3, bad: [] });
    expect(ftIn(' 6 ', '')).toEqual({ cm: 182.9, bad: [] });
    expect(ftIn('5', '11.9')).toEqual({ cm: 182.6, bad: [] });
  });

  it.each(['12', '14', '-1', 'x'])('refuses %s inches and names the inches', (inches) => {
    expect(ftIn('5', inches)).toEqual({ cm: null, bad: ['inches'] });
  });

  it.each(['', '0', '9', '10', '5.5', 'x'])('refuses "%s" feet and names the feet', (feet) => {
    expect(ftIn(feet, '9')).toEqual({ cm: null, bad: ['feet'] });
  });

  it('names both when both are wrong', () => {
    expect(ftIn('9', '14').bad).toEqual(['feet', 'inches']);
  });

  it('goes from 3 ft 4 in to 8 ft 11.9 in', () => {
    expect(ftIn('3', '3')).toEqual({ cm: null, bad: ['feet'] });
    expect(ftIn('3', '4').bad).toEqual([]);
    expect(ftIn('8', '11.9').bad).toEqual([]);
  });
});

describe('a height typed in centimetres', () => {
  it('goes from 100 to 305', () => {
    expect(cm('100')).toEqual({ cm: 100, bad: [] });
    expect(cm('305')).toEqual({ cm: 305, bad: [] });
    for (const typed of ['', '99.9', '305.1', 'x', '1e999'])
      expect(cm(typed)).toEqual({ cm: null, bad: ['cm'] });
  });
});
