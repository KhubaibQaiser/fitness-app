import { describe, expect, it } from 'vitest';
import { ltrIsolate, paceHaptic, paceRange, stopAtFloor } from './pace-floor';

describe('pace slider floor (F5, O66)', () => {
  it('stops the thumb at the floor; the coach cannot go past it', () => {
    expect(stopAtFloor(1400, 2400, 1200, 1500)).toEqual({ kcal: 1500, atFloor: true });
    expect(stopAtFloor(1890, 2400, 1200, 1500)).toEqual({ kcal: 1890, atFloor: false });
    expect(paceRange(2400, 1200, 1500)).toEqual({ lo: 1500, hi: 2400 });
    expect(paceRange(2400, 1200, undefined)).toEqual({ lo: 1200, hi: 2400 });
  });

  it('ticks on a named stop and gives the bound tick at the floor', () => {
    expect(paceHaptic(1900, 1890, [2140, 1890, 1640], 1500)).toBe('select');
    expect(paceHaptic(1525, 1500, [2140, 1890, 1640], 1500)).toBe('bound');
    expect(paceHaptic(1800, 1775, [2140, 1890, 1640], 1500)).toBeNull();
    expect(paceHaptic(1500, 1500, [], 1500)).toBeNull();
  });

  it('isolates a number and its unit for right-to-left text', () => {
    expect(ltrIsolate('1,500 kcal')).toBe('⁦1,500 kcal⁩');
  });
});
