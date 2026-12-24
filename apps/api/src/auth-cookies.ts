import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import { TOKEN_TRANSPORT_BODY, TOKEN_TRANSPORT_HEADER } from '@gymos/core';
import {
  ACCESS_COOKIE_NAME,
  HINT_COOKIE_NAME,
  REFRESH_COOKIE_NAME,
  REFRESH_HEADER_NAME,
} from './auth/constants';
import { ACCESS_TOKEN_TTL_SECONDS } from './auth/jwt';
import { type AppContext } from './http';

export const readRefreshToken = (c: AppContext): string | undefined => {
  const fromCookie = getCookie(c, REFRESH_COOKIE_NAME);
  if (fromCookie !== undefined && fromCookie.length > 0) return fromCookie;
  const fromHeader = c.req.header(REFRESH_HEADER_NAME);
  if (fromHeader !== undefined && fromHeader.length > 0) return fromHeader;
  return undefined;
};

export const hasSessionCookie = (c: AppContext): boolean =>
  getCookie(c, ACCESS_COOKIE_NAME) !== undefined || getCookie(c, REFRESH_COOKIE_NAME) !== undefined;

/**
 * ADR-0029 Z1: tokens go in a response body only to native, a request that sent the body-transport
 * header and carried no session cookie (even an empty one). So a refresh token read from a cookie is
 * never echoed, and web never holds a token in JavaScript.
 */
export const wantsBodyTokens = (c: AppContext): boolean =>
  c.req.header(TOKEN_TRANSPORT_HEADER) === TOKEN_TRANSPORT_BODY && !hasSessionCookie(c);

/**
 * `Lax`, not `Strict`: WebKit drops `SameSite=Strict` cookies across browser
 * relaunch / tab restore, which signs Safari users out on refresh. Cross-site
 * mutations stay blocked by the `sec-fetch-site` check on `/v1/*`.
 */
export const setRefreshCookie = (c: AppContext, refreshToken: string, maxAgeSec: number): void => {
  const https =
    c.req.header('x-forwarded-proto') === 'https' || new URL(c.req.url).protocol === 'https:';
  setCookie(c, REFRESH_COOKIE_NAME, refreshToken, {
    httpOnly: true,
    secure: https,
    sameSite: 'Lax',
    path: '/',
    maxAge: maxAgeSec,
  });
};

export const setAccessCookie = (c: AppContext, accessToken: string): void => {
  const https =
    c.req.header('x-forwarded-proto') === 'https' || new URL(c.req.url).protocol === 'https:';
  setCookie(c, ACCESS_COOKIE_NAME, accessToken, {
    httpOnly: true,
    secure: https,
    sameSite: 'Lax',
    path: '/',
    maxAge: ACCESS_TOKEN_TTL_SECONDS,
  });
};

/**
 * The `gymos_hint` cookie: the access and session expiries (epoch seconds) for page script, with
 * the session cookies' `Path`, `SameSite` and `Secure` rule and the session's remaining life.
 */
export const setHintCookie = (
  c: AppContext,
  accessExp: number,
  sessionExp: number,
  maxAgeSec: number,
): void => {
  const https =
    c.req.header('x-forwarded-proto') === 'https' || new URL(c.req.url).protocol === 'https:';
  setCookie(c, HINT_COOKIE_NAME, `${accessExp}.${sessionExp}`, {
    httpOnly: false,
    secure: https,
    sameSite: 'Lax',
    path: '/',
    maxAge: maxAgeSec,
  });
};

export const clearRefreshCookie = (c: AppContext): void => {
  deleteCookie(c, REFRESH_COOKIE_NAME, { path: '/' });
};

export const clearAccessCookie = (c: AppContext): void => {
  deleteCookie(c, ACCESS_COOKIE_NAME, { path: '/' });
};

/** Clear the web session cookies and the hint (logout / hard auth failure). */
export const clearAuthCookies = (c: AppContext): void => {
  clearRefreshCookie(c);
  clearAccessCookie(c);
  deleteCookie(c, HINT_COOKIE_NAME, { path: '/' });
};
