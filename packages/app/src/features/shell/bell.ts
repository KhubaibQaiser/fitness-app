/** Where this device keeps the unread count it last showed in the inbox (O72). */
export const INBOX_SEEN_KEY = 'gymos.inbox.seenUnread';

/**
 * Opening the inbox clears the bell while each notice stays unread (O72). The bell counts unread notices
 * beyond the count seen at the last visit; reading notices lowers the baseline with them, so a notice
 * that arrives later still shows.
 */
export const nextSeenBaseline = (unread: number, seen: number, onInbox: boolean): number =>
  onInbox ? unread : Math.min(seen, unread);

/** The badge text: "99+" above 99, none at zero or while the count hasn't loaded (O71). */
export const bellBadge = (unread: number | undefined, seen: number): string | null => {
  if (unread === undefined) return null;
  const count = unread - Math.min(seen, unread);
  if (count === 0) return null;
  return count > 99 ? '99+' : String(count);
};

/** The bell's accessible name carries the count (O71); the screen is called Inbox (O72). */
export const bellLabel = (badge: string | null) => (badge ? `Inbox, ${badge} unread` : 'Inbox');
