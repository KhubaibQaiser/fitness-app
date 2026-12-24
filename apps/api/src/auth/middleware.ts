import { getCookie } from 'hono/cookie';
import { type Db } from '@gymos/db';
import { isSessionActive, resolvePrincipal } from '@gymos/modules/identity';
import { type AppDeps } from '../app-deps';
import { hasSessionCookie } from '../auth-cookies';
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

type WebOrigin = string | undefined;

const isCrossSite = (c: AppContext, webOrigin: WebOrigin): boolean => {
  const site = c.req.header('sec-fetch-site');
  if (site !== undefined) return site !== 'same-origin' && site !== 'none';
  const origin = c.req.header('origin');
  if (origin !== undefined) return origin !== webOrigin;
  return hasSessionCookie(c);
};

const hasBodyOtherThanJson = (c: AppContext): boolean => {
  const type = c.req.header('content-type');
  if (type !== undefined) return type.split(';')[0]?.trim().toLowerCase() !== 'application/json';
  return (
    Number(c.req.header('content-length') ?? 0) > 0 ||
    c.req.header('transfer-encoding') !== undefined
  );
};

const unsafeRequestProblem = (c: AppContext, webOrigin: WebOrigin): Response | undefined => {
  if (c.req.method === 'GET') return undefined;
  if (isCrossSite(c, webOrigin)) {
    return problemResponse(c, 403, 'CROSS_SITE_BLOCKED', 'Cross-site requests are not allowed');
  }
  if (hasBodyOtherThanJson(c)) {
    return problemResponse(c, 415, 'UNSUPPORTED_MEDIA_TYPE', 'Send the request body as JSON');
  }
  return undefined;
};

export const createCrossSiteGuard =
  ({ WEB_ORIGIN }: Pick<AppDeps['env'], 'WEB_ORIGIN'>) =>
  async (c: AppContext, next: () => Promise<void>) =>
    unsafeRequestProblem(c, WEB_ORIGIN) ?? next();

/**
 * The `/v1/*` auth gate, in this order: access token (Bearer first, then the cookie), JWT check,
 * live-session check, the cross-site and
 * JSON checks on every method but GET, then the principal on the context.
 */
export const createAuthMiddleware =
  (db: Db, env: Pick<AppDeps['env'], 'JWT_ACCESS_SECRET' | 'WEB_ORIGIN'>) =>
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

    const problem = unsafeRequestProblem(c, env.WEB_ORIGIN);
    if (problem !== undefined) return problem;

    const principal = await resolvePrincipal(db, claims.sub, claims.orgId);
    c.set('principal', principal);
    c.set('sessionId', claims.sid);
    return next();
  };
