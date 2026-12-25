import { describe, expect, it } from 'vitest';
import { addressHref, addressRead } from '../../lib/address-params';
import { CLIENTS_ADDRESS } from './clients-address';

const from = (query: string) => {
  const params = new URLSearchParams(query);
  return addressRead(CLIENTS_ADDRESS, (key) => params.get(key));
};

describe('the page address (design.md 8.3, B34)', () => {
  it('holds the chip, the order and the search as query parameters, each left out at its default', () => {
    expect(
      addressHref(CLIENTS_ADDRESS, '/clients', '', { show: 'all', sort: 'status', q: '' }),
    ).toBe('/clients');
    expect(
      addressHref(CLIENTS_ADDRESS, '/clients', '', { show: 'attention', sort: 'name', q: 'adn' }),
    ).toBe('/clients?show=attention&sort=name&q=adn');
  });

  it('reads them back, and ignores an unknown chip or order', () => {
    expect(from('show=new&sort=name&q=adn')).toEqual({ show: 'new', sort: 'name', q: 'adn' });
    expect(from('show=nope&sort=weight')).toEqual({ show: 'all', sort: 'status', q: '' });
  });

  it('cuts a search to what the server takes', () => {
    expect(from(`q=${'a'.repeat(200)}`).q).toHaveLength(120);
  });
});
