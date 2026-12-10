import type { ClientsShow, ClientsSort } from './clients-copy';

export type ClientsAddress = { show: ClientsShow; sort: ClientsSort };

const SHOWS: readonly string[] = ['attention', 'new', 'onTrack'];

/**
 * The chip and the order in the address fragment, each left out at its default (design.md 8.3, as built).
 * The search is never written or read: a client's name does not belong in an address (O200).
 */
export const clientsAddressWrite = ({ show, sort }: ClientsAddress): string => {
  const p = new URLSearchParams();
  if (show !== 'all') p.set('show', show);
  if (sort !== 'status') p.set('sort', sort);
  const text = p.toString();
  return text === '' ? '' : `#${text}`;
};

/** An unknown chip or order is ignored. */
export const clientsAddressRead = (hash: string): ClientsAddress => {
  const p = new URLSearchParams(hash.replace(/^#/, ''));
  const show = p.get('show') ?? '';
  return {
    show: SHOWS.includes(show) ? (show as ClientsShow) : 'all',
    sort: p.get('sort') === 'name' ? 'name' : 'status',
  };
};
