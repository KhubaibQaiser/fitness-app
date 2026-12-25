import { addressPick, type AddressSpec } from '../../lib/address-params';
import type { InboxFilter } from './inbox-copy';

export type InboxAddress = { show: InboxFilter };

export const INBOX_ADDRESS: AddressSpec<InboxAddress> = { show: addressPick('action', ['all']) };
