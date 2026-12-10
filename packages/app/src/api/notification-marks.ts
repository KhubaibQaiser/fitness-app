import type { Notification } from '@gymos/contracts';
import type { PulseSnapshot } from './pulse';

type List = { items: Notification[] };

/**
 * The Inbox's optimistic read (design.md 7.4, 7.5): `ids` ('all', or one `{ id }`) turn read at `at` in the cached
 * list, and the pulse's unread count (the chip's and the dock's, O262) falls by as many as turned, so both
 * counts roll together before the server answers. Anything not cached is left as it is.
 */
export const markNotices = (
  list: List | undefined,
  pulse: PulseSnapshot | undefined,
  ids: { id: string } | 'all',
  at: string,
): { list: List | undefined; pulse: PulseSnapshot | undefined } => {
  let turned = 0;
  const items = list?.items.map((n) => {
    if (n.readAt !== null || (ids !== 'all' && n.id !== ids.id)) return n;
    turned += 1;
    return { ...n, readAt: at };
  });
  const unread =
    pulse === undefined
      ? undefined
      : ids === 'all'
        ? 0
        : Math.max(0, pulse.pulse.unreadCount - turned);
  return {
    list: items === undefined ? list : { items },
    pulse:
      pulse === undefined || unread === undefined
        ? pulse
        : { ...pulse, pulse: { ...pulse.pulse, unreadCount: unread } },
  };
};
