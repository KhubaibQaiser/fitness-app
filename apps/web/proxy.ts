import { NextResponse, type NextRequest } from 'next/server';

/** Must match `REFRESH_COOKIE_NAME` in apps/api — HttpOnly session cookie. Presence only. */
const REFRESH_COOKIE = 'gymos_refresh';

/** Must match `HINT_COOKIE_NAME` in apps/api. Page script writes `signed-out` when a sign-out could not reach the API. */
const HINT_COOKIE = 'gymos_hint';

/**
 * The old sign-out path. It only continues to /login now and changes no cookie, so a router prefetch
 * of it cannot end a session (ADR-0029 Z5, ADR-0028 probe P7).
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
  // A `signed-out` hint means this browser signed out but its cookies are still set: serve /login,
  // never bounce it back to / (the "Redirecting…" loop).
  const hasSession =
    request.cookies.has(REFRESH_COOKIE) && request.cookies.get(HINT_COOKIE)?.value !== 'signed-out';

  if (pathname === SIGNED_OUT_PATH) return NextResponse.redirect(new URL('/login', request.url));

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
