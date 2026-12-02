import { storage } from '@gymos/platform';
import { accountKey } from './account-storage';

export type RecentClient = { id: string; name: string };

const MAX = 5;

/** The palette's recent clients, newest first, one entry per client (F6 requirement 1). */
export const pushRecent = (list: readonly RecentClient[], entry: RecentClient): RecentClient[] =>
  [entry, ...list.filter((c) => c.id !== entry.id)].slice(0, MAX);

const isRecent = (v: unknown): v is RecentClient =>
  typeof v === 'object' &&
  v !== null &&
  typeof (v as RecentClient).id === 'string' &&
  typeof (v as RecentClient).name === 'string';

/** This account's recent clients on this device. */
export const readRecentClients = (userId: string): RecentClient[] => {
  const key = accountKey('gymos.palette.recentClients', userId);
  const raw = storage.getItem(key);
  if (raw === null) return [];
  const parsed: unknown = JSON.parse(raw);
  if (!Array.isArray(parsed) || !parsed.every(isRecent)) {
    throw new Error(`${key} holds something other than a list of recent clients`);
  }
  return parsed;
};

export const rememberClient = (userId: string, entry: RecentClient): void => {
  storage.setItem(
    accountKey('gymos.palette.recentClients', userId),
    JSON.stringify(pushRecent(readRecentClients(userId), entry)),
  );
};
