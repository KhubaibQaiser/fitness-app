import {
  clientHubTabFromSegment,
  isClientHubPath,
  type ClientHubTabId,
} from '../client-detail/client-hub-tabs';

/**
 * The open client of a client page address and its section, or null; and whether the address is the roster's
 * at all.
 */
export const clientsDeckRoute = (
  pathname: string,
): { deck: boolean; openId: string | null; section: ClientHubTabId } => {
  const hub = isClientHubPath(pathname);
  const parts = pathname.split('/');
  return {
    deck: pathname === '/clients' || hub,
    openId: hub ? (parts[2] ?? null) : null,
    section: (hub ? clientHubTabFromSegment(parts[3]) : null) ?? 'overview',
  };
};

export type ClientsDeckShown = { id: string; section: ClientHubTabId };

/**
 * Phone (owner, 2026-12-11): the page the address just left, kept drawn so it can shrink back into its row.
 * Only when the browser's Back took it (its own back button or Escape has played the move already, and says so
 * as the closing page); desktop closes with no move.
 */
export const clientsDeckHold = (
  last: ClientsDeckShown | null,
  openId: string | null,
  at: { phone: boolean; closing: string | null },
): ClientsDeckShown | null =>
  last === null || openId !== null || !at.phone || at.closing === last.id ? null : last;
