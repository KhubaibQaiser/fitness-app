import {
  addressPick,
  addressText,
  type AddressMove,
  type AddressSpec,
} from '../../lib/address-params';
import type { ClientsShow, ClientsSort } from './clients-copy';

export type ClientsAddress = { show: ClientsShow; sort: ClientsSort; q: string };

const SEARCH_MAX = 120;

export const CLIENTS_ADDRESS: AddressSpec<ClientsAddress> = {
  show: addressPick('all', ['attention', 'new', 'onTrack']),
  sort: addressPick('status', ['name']),
  q: addressText(SEARCH_MAX),
};

export const clientsKeepsChoices = ({ from, to, pushed, bare }: AddressMove): boolean =>
  to === '/clients' ? !pushed && from !== '/clients' : bare;
