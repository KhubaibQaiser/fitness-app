'use client';

import { useEffect, useState } from 'react';
import { storage } from '@gymos/platform';
import { usePulse } from '../../api';
import { bellBadge, bellLabel, INBOX_SEEN_KEY, nextSeenBaseline } from './bell';

const readSeen = (): number => {
  const raw = storage.getItem(INBOX_SEEN_KEY) ?? '0';
  const seen = Number(raw);
  if (!Number.isInteger(seen) || seen < 0) throw new Error(`${INBOX_SEEN_KEY} holds "${raw}"`);
  return seen;
};

/**
 * The bell's badge and name from the pulse (F7.1). Its count is unread notices beyond those seen at the
 * last inbox visit (O72); a failed or pending pulse shows no badge (O71). The shell mounts the pulse once.
 */
export const useBell = (pathname: string) => {
  const pulse = usePulse();
  const unread = pulse.isError ? undefined : pulse.data?.pulse.unreadCount;
  const [seen, setSeen] = useState(readSeen);
  const onInbox = pathname === '/notifications';
  useEffect(() => {
    if (unread === undefined) return;
    const next = nextSeenBaseline(unread, seen, onInbox);
    if (next === seen) return;
    storage.setItem(INBOX_SEEN_KEY, String(next));
    setSeen(next);
  }, [unread, seen, onInbox]);
  const badge = bellBadge(unread, seen);
  return { badge, label: bellLabel(badge) };
};
