import { getApiClientConfig } from '@gymos/contracts';
import { storage } from '@gymos/platform';
import { CLIENTS_COUNTS_KEY } from '../clients/clients-kept';

/** What this device keeps for one signed-in account. The end of a session clears every one of them. */
export const ACCOUNT_KEYS = ['gymos.palette.recentClients'] as const;
export type AccountKey = (typeof ACCOUNT_KEYS)[number];

/**
 * The stored key for one account: the tenant, which the API host picks (`Me` carries no tenant id),
 * and the user. Another account on the same device reads its own keys only.
 */
export const accountKey = (key: AccountKey, userId: string): string =>
  `${key}:${getApiClientConfig().baseUrl}:${userId}`;

/** The end of a session: forget the kept counts and every account's recent clients on this device. */
export const clearAccountStorage = (): void => {
  storage.removeItem(CLIENTS_COUNTS_KEY);
  for (const stored of storage.keys())
    if (ACCOUNT_KEYS.some((key) => stored.startsWith(`${key}:`))) storage.removeItem(stored);
};
