import { describe, expect, it } from 'vitest';
import { clientsAddressRead, clientsAddressWrite } from './clients-address';

describe('the page address (design.md 8.3, as built)', () => {
  it('leaves the defaults out', () => {
    expect(clientsAddressWrite({ show: 'all', sort: 'status' })).toBe('');
    expect(clientsAddressWrite({ show: 'attention', sort: 'status' })).toBe('#show=attention');
    expect(clientsAddressWrite({ show: 'onTrack', sort: 'name' })).toBe('#show=onTrack&sort=name');
  });
  it('reads the chip and the order back', () => {
    expect(clientsAddressRead('#show=new&sort=name')).toEqual({ show: 'new', sort: 'name' });
    expect(clientsAddressRead('')).toEqual({ show: 'all', sort: 'status' });
  });
  it('ignores an unknown chip or order, and never reads a search', () => {
    expect(clientsAddressRead('#q=someone&show=nope&sort=weight')).toEqual({
      show: 'all',
      sort: 'status',
    });
  });
});
