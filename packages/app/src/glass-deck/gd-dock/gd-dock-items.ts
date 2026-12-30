import { gdDockBadge, gdInboxName } from '@gymos/ui';
import type { GdSegmentedItem } from '../gd-segmented/gd-segmented-types';

/** The five places (9.3, O261): Today, Clients, Inbox, Tools, Account. The ids are the routes. */
export const GD_DOCK_ITEMS = [
  { id: '/', label: 'Today', icon: 'today' },
  { id: '/clients', label: 'Clients', icon: 'users' },
  { id: '/notifications', label: 'Inbox', icon: 'inbox' },
  { id: '/tools', label: 'Tools', icon: 'tools' },
  { id: '/settings', label: 'Account', icon: 'user' },
] as const;

export type GdDockHref = (typeof GD_DOCK_ITEMS)[number]['id'];

/** The items as the dock draws them: Inbox carries the unread count and says it in its name (9.3, O262). */
export const gdDockItems = (unread: number | undefined): readonly GdSegmentedItem[] =>
  GD_DOCK_ITEMS.map((item) =>
    item.id === '/notifications'
      ? { ...item, badge: gdDockBadge(unread), name: gdInboxName(unread) }
      : item,
  );

/**
 * The item a route stands under: its own page and every page below it (a client's pages keep Clients
 * current). Null on a route that is none of the five: the thumb hides (9.3).
 */
export const gdDockActive = (pathname: string): GdDockHref | null =>
  GD_DOCK_ITEMS.find(({ id }) =>
    id === '/' ? pathname === '/' : pathname === id || pathname.startsWith(`${id}/`),
  )?.id ?? null;
