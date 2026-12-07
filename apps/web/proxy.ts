import { NextResponse, type NextRequest } from 'next/server';

/** Must match `REFRESH_COOKIE_NAME` in apps/api — HttpOnly session cookie. Presence only. */
const REFRESH_COOKIE = 'gymos_refresh';

/** Must match `ACCESS_COOKIE_NAME` in apps/api. */
const ACCESS_COOKIE = 'gymos_access';

/**
 * Where the app goes when the session is over. Removes both session cookies and continues to
 * /login, so a dead cookie can never bounce /login back to / (the "Redirecting…" loop).
 * Local only: it revokes nothing, the API has already rejected or ended the session.
 */
const SIGNED_OUT_PATH = '/signed-out';

const PUBLIC_PATHS = ['/login', '/signup', '/forgot-password', '/enter'] as const;

const isPublicPath = (pathname: string): boolean =>
  PUBLIC_PATHS.some((path) => pathname === path || pathname.startsWith(`${path}/`));

/** Today's fixture page (`app/dev/today`) needs no session in development; in production it stays gated. */
const isDevFixturePath = (pathname: string): boolean =>
  process.env.NODE_ENV === 'development' && pathname === '/dev/today';

/**
 * Optimistic route gate — not authorization. Access JWT verification stays on `/v1/*`.
 * Do not check `gymos_access` expiry here (15m TTL would false-logout a valid refresh).
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const hasSession = request.cookies.has(REFRESH_COOKIE);

  // Not for another site's link or image, nor a typed address. A browser too old to send the
  // header is let through, or it would be stuck behind the dead cookie.
  const fetchSite = request.headers.get('sec-fetch-site');
  if (pathname === SIGNED_OUT_PATH && (fetchSite === null || fetchSite === 'same-origin')) {
    const response = NextResponse.redirect(new URL('/login', request.url));
    response.cookies.delete(REFRESH_COOKIE);
    response.cookies.delete(ACCESS_COOKIE);
    return response;
  }

  if (isDevFixturePath(pathname)) return NextResponse.next();

  if (isPublicPath(pathname)) {
    if (hasSession) {
      return NextResponse.redirect(new URL('/', request.url));
    }
    return NextResponse.next();
  }

  if (!hasSession) {
    return NextResponse.redirect(new URL('/login', request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/((?!v1/|gate/|health/|_next/static|_next/image|favicon.ico|manifest.webmanifest|auth/[^/]+\\.avif$|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)',
  ],
};
