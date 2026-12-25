import { describe, expect, it } from 'vitest';
import {
  addressHref,
  addressPick,
  addressRead,
  addressText,
  type AddressSpec,
} from './address-params';

type Filters = { show: 'all' | 'new'; q: string };
const spec: AddressSpec<Filters> = {
  show: addressPick('all', ['new']),
  q: addressText(5),
};
const from = (query: string) => {
  const params = new URLSearchParams(query);
  return addressRead(spec, (key) => params.get(key));
};

describe('a screen choice in the address', () => {
  it('reads each parameter, and the default where it is absent', () => {
    expect(from('show=new&q=adn')).toEqual({ show: 'new', q: 'adn' });
    expect(from('')).toEqual({ show: 'all', q: '' });
  });

  it('gives the default for a value it does not know, and trims and cuts free text', () => {
    expect(from('show=nope&q=%20adnan%20demo')).toEqual({ show: 'all', q: 'adnan' });
  });

  it('leaves the defaults out and keeps parameters that are not its own', () => {
    expect(addressHref(spec, '/clients', '', { show: 'all', q: '' })).toBe('/clients');
    expect(addressHref(spec, '/clients', '?from=today&show=new', { show: 'all', q: 'a b' })).toBe(
      '/clients?from=today&q=a+b',
    );
  });
});
