'use client';

import { useEffect, useReducer } from 'react';
import { storage } from '@gymos/platform';
import { useMe, usePulse } from '../../api';
import { accountKey } from './account-storage';
import { bellBadge, bellLabel, INBOX_SEEN_KEY, nextSeenBaseline } from './bell';

/** The unread count this account last saw in the inbox, on this device. */
export const readSeen = (userId: string): number => {
  const key = accountKey(INBOX_SEEN_KEY, userId);
  const raw = storage.getItem(key) ?? '0';
  const seen = Number(raw);
  if (!Number.isInteger(seen) || seen < 0) throw new Error(`${key} holds "${raw}"`);
  return seen;
};

/**
 * The bell's badge and name from the pulse (F7.1). Its count is unread notices beyond those seen at the
 * last inbox visit (O72), kept per account; a failed or pending pulse, or an unknown coach, shows no
 * badge (O71). The shell mounts the pulse once.
 */
export const useBell = (pathname: string) => {
  const pulse = usePulse();
  const userId = useMe().data?.userId;
  const unread = pulse.isError ? undefined : pulse.data?.pulse.unreadCount;
  const [, rerender] = useReducer((n: number) => n + 1, 0);
  const seen = userId === undefined ? undefined : readSeen(userId);
  const onInbox = pathname === '/notifications';
  useEffect(() => {
    if (unread === undefined || userId === undefined || seen === undefined) return;
    const next = nextSeenBaseline(unread, seen, onInbox);
    if (next === seen) return;
    storage.setItem(accountKey(INBOX_SEEN_KEY, userId), String(next));
    rerender();
  }, [unread, seen, onInbox, userId]);
  const badge = seen === undefined ? null : bellBadge(unread, seen);
  return { badge, label: bellLabel(badge) };
};
