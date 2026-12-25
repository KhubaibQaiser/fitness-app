import { getCookie } from 'hono/cookie';
import { type Db } from '@gymos/db';
import { isSessionActive, resolvePrincipal } from '@gymos/modules/identity';
import { type AppDeps } from '../app-deps';
import { type AppContext } from '../http';
import { problemResponse } from '../problems';
import { ACCESS_COOKIE_NAME } from './constants';
import { verifyAccessToken } from './jwt';

/** `/v1` paths that run without a signed-in principal. */
export const PUBLIC_PATHS = new Set([
  '/v1/config/public',
  '/v1/auth/login',
  '/v1/auth/refresh',
  '/v1/auth/logout',
  '/v1/auth/signup/coach/start',
  '/v1/auth/signup/coach/confirm',
  '/v1/auth/signup/coach/resend',
  '/v1/auth/password/forgot',
  '/v1/auth/password/reset',
]);

const isCrossSite = (c: AppContext): boolean => {
  const site = c.req.header('sec-fetch-site');
  return c.req.method !== 'GET' && site !== undefined && site !== 'same-origin' && site !== 'none';
};

const crossSiteProblem = (c: AppContext): Response =>
  problemResponse(c, 403, 'CROSS_SITE_BLOCKED', 'Cross-site requests are not allowed');

export const refuseCrossSite = async (c: AppContext, next: () => Promise<void>) =>
  isCrossSite(c) ? crossSiteProblem(c) : next();

/**
 * The `/v1/*` auth gate, in this order: access token (Bearer first, then the cookie), JWT check,
 * live-session check, `Sec-Fetch-Site` check on
 * every method but GET, then the principal on the context.
 */
export const createAuthMiddleware =
  (db: Db, env: Pick<AppDeps['env'], 'JWT_ACCESS_SECRET'>) =>
  async (c: AppContext, next: () => Promise<void>) => {
    if (PUBLIC_PATHS.has(c.req.path)) return next();

    const header = c.req.header('authorization');
    const bearer = header?.match(/^Bearer\s+(.+)$/i)?.[1];
    const fromCookie = getCookie(c, ACCESS_COOKIE_NAME);
    const accessToken =
      bearer !== undefined && bearer.length > 0
        ? bearer
        : fromCookie !== undefined && fromCookie.length > 0
          ? fromCookie
          : undefined;
    if (accessToken === undefined) {
      return problemResponse(c, 401, 'AUTH_REQUIRED', 'Sign in to use the app');
    }
    const claims = await verifyAccessToken(accessToken, env.JWT_ACCESS_SECRET);
    if (claims === null) {
      return problemResponse(c, 401, 'AUTH_REQUIRED', 'Session expired. Please sign in again');
    }

    const sessionLive = await isSessionActive(db, {
      sessionId: claims.sid,
      userId: claims.sub,
    });
    if (!sessionLive) {
      return problemResponse(c, 401, 'AUTH_REQUIRED', 'Session expired. Please sign in again');
    }

    if (isCrossSite(c)) return crossSiteProblem(c);

    const principal = await resolvePrincipal(db, claims.sub, claims.orgId);
    c.set('principal', principal);
    c.set('sessionId', claims.sid);
    return next();
  };
