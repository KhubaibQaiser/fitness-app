import { cookies } from 'next/headers';

/** Must match `REFRESH_COOKIE` in `proxy.ts` (and `REFRESH_COOKIE_NAME` in apps/api). Presence only. */
const REFRESH_COOKIE = 'gymos_refresh';

/**
 * Whether the request carries a session, as the sign-in proxy judges it (presence, not validity): every coach
 * route has one, since the proxy sends the rest to sign in, except an address the proxy does not see.
 */
export const hasSession = async (): Promise<boolean> => (await cookies()).has(REFRESH_COOKIE);
