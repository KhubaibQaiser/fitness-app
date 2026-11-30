import { storage } from '@gymos/platform';

export type RecentClient = { id: string; name: string };

const KEY = 'gymos.palette.recentClients';
const MAX = 5;

/** The palette's recent clients, newest first, one entry per client (F6 requirement 1). */
export const pushRecent = (list: readonly RecentClient[], entry: RecentClient): RecentClient[] =>
  [entry, ...list.filter((c) => c.id !== entry.id)].slice(0, MAX);

const isRecent = (v: unknown): v is RecentClient =>
  typeof v === 'object' &&
  v !== null &&
  typeof (v as RecentClient).id === 'string' &&
  typeof (v as RecentClient).name === 'string';

export const readRecentClients = (): RecentClient[] => {
  const raw = storage.getItem(KEY);
  if (raw === null) return [];
  const parsed: unknown = JSON.parse(raw);
  if (!Array.isArray(parsed) || !parsed.every(isRecent)) {
    throw new Error(`${KEY} holds something other than a list of recent clients`);
  }
  return parsed;
};

export const rememberClient = (entry: RecentClient): void => {
  storage.setItem(KEY, JSON.stringify(pushRecent(readRecentClients(), entry)));
};
