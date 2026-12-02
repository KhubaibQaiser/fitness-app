import { getApiClientConfig } from '@gymos/contracts';
import { storage } from '@gymos/platform';

/** What this device keeps for one signed-in account. Sign-out clears every one of them. */
export const ACCOUNT_KEYS = ['gymos.palette.recentClients', 'gymos.inbox.seenUnread'] as const;
export type AccountKey = (typeof ACCOUNT_KEYS)[number];

/**
 * The stored key for one account: the tenant, which the API host picks (`Me` carries no tenant id),
 * and the user. Another account on the same device reads its own keys only.
 */
export const accountKey = (key: AccountKey, userId: string): string =>
  `${key}:${getApiClientConfig().baseUrl}:${userId}`;

/** Sign-out: forget this account's recent clients and inbox baseline on this device. */
export const clearAccountStorage = (userId: string): void => {
  for (const key of ACCOUNT_KEYS) storage.removeItem(accountKey(key, userId));
};
