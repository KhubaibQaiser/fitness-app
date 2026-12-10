import { isClientHubPath } from '../client-detail/client-hub-tabs';

/** The open client of a client page address, or null; and whether the address is the roster's at all. */
export const clientsDeckRoute = (pathname: string): { deck: boolean; openId: string | null } => {
  const openId = isClientHubPath(pathname) ? (pathname.split('/')[2] ?? null) : null;
  return { deck: pathname === '/clients' || openId !== null, openId };
};
