import { clientPageAddress, type ClientPageSection } from '../client-page/client-page-section';
import { matchRoute } from '../shell/route-map';

export type ClientForm = 'vitals' | 'goal' | 'dietary';

const FORM_ROUTES: Readonly<Partial<Record<string, ClientForm>>> = {
  '/clients/[clientId]/vitals/new': 'vitals',
  '/clients/[clientId]/goal/new': 'goal',
  '/clients/[clientId]/dietary': 'dietary',
};

/**
 * The open client of a client page address and its section, or null; and whether the address is the roster's
 * at all.
 */
export const clientsDeckRoute = (
  pathname: string,
): {
  deck: boolean;
  openId: string | null;
  section: ClientPageSection;
  form: ClientForm | null;
} => {
  const form = FORM_ROUTES[matchRoute(pathname)?.pattern ?? ''];
  if (form !== undefined)
    return {
      deck: true,
      openId: pathname.split('/')[2] ?? null,
      section: 'overview',
      form,
    };
  const page = clientPageAddress(pathname);
  return {
    deck: pathname === '/clients' || page !== null,
    openId: page?.id ?? null,
    section: page?.section ?? 'overview',
    form: null,
  };
};

export type ClientsDeckShown = { id: string; section: ClientPageSection };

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
