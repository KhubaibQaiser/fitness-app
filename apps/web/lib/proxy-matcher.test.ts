import { getRedirectUrl, unstable_doesMiddlewareMatch } from 'next/experimental/testing/server';
import { NextRequest } from 'next/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { config, proxy } from '../proxy';

/**
 * The sign-in proxy skips static images, so a signed-out visitor gets them instead of a redirect to /login.
 * F8: `AuthHero` on the login page picks the AVIF file first, and a `<picture>` doesn't fall back once it has
 * picked a source, so a redirected AVIF would be a broken hero.
 */
const runsOn = (path: string) =>
  unstable_doesMiddlewareMatch({ config, url: `http://localhost${path}` });

describe('the sign-in proxy matcher', () => {
  it.each(['/auth/hero-648.avif', '/auth/hero-864.avif', '/auth/hero-864.webp', '/icon.png'])(
    'lets a signed-out request load %s',
    (path) => {
      expect(runsOn(path)).toBe(false);
    },
  );

  it.each(['/clients', '/clients/x.avif', '/x.avif', '/auth/x/y.avif'])(
    'still sends a signed-out %s to /login',
    (path) => {
      expect(runsOn(path)).toBe(true);
      expect(getRedirectUrl(proxy(new NextRequest(`http://localhost${path}`)))).toBe(
        'http://localhost/login',
      );
    },
  );
});

const request = (path: string, headers: Record<string, string> = {}) =>
  new NextRequest(`http://localhost${path}`, {
    headers: { cookie: 'gymos_refresh=dead; gymos_access=dead', ...headers },
  });

describe('the sign-in proxy and /signed-out (ADR-0029 Z5)', () => {
  // A router prefetch, an RSC fetch and a click all send same-origin GETs; none may end the session.
  it.each([
    { 'sec-fetch-site': 'same-origin', 'next-router-prefetch': '1', rsc: '1' },
    { 'sec-fetch-site': 'same-origin', rsc: '1' },
    { 'sec-fetch-site': 'same-origin' },
    {},
  ])('keeps the session cookies on a GET of /signed-out (%o)', (headers) => {
    const response = proxy(request('/signed-out', headers));
    expect(response.headers.getSetCookie()).toEqual([]);
    expect(getRedirectUrl(response)).toBe('http://localhost/login');
  });

  it('still keeps a signed-in visitor off /login', () => {
    expect(getRedirectUrl(proxy(request('/login')))).toBe('http://localhost/');
  });
});

describe('the sign-in proxy with a signed-out hint', () => {
  const signedOut = (path: string) =>
    proxy(
      new NextRequest(`http://localhost${path}`, {
        headers: { cookie: 'gymos_refresh=live; gymos_access=live; gymos_hint=signed-out' },
      }),
    );

  it('serves /login although the session cookies are still set, and clears nothing', () => {
    const response = signedOut('/login');
    expect(getRedirectUrl(response)).toBeNull();
    expect(response.headers.getSetCookie()).toEqual([]);
  });

  it('sends a coach route to /login', () => {
    expect(getRedirectUrl(signedOut('/clients'))).toBe('http://localhost/login');
  });

  it('treats a live hint as signed in', () => {
    const live = proxy(
      new NextRequest('http://localhost/login', {
        headers: { cookie: 'gymos_refresh=live; gymos_hint=1.2' },
      }),
    );
    expect(getRedirectUrl(live)).toBe('http://localhost/');
  });
});

describe("the sign-in proxy and Today's dev fixture page", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });
  const signedOut = (path: string) =>
    getRedirectUrl(proxy(new NextRequest(`http://localhost${path}`)));

  it('lets a signed-out visitor open /dev/today in development', () => {
    vi.stubEnv('NODE_ENV', 'development');
    expect(signedOut('/dev/today?fixture=populated')).toBeNull();
  });

  it.each(['production', 'test'])('keeps /dev/today behind sign-in in %s', (env) => {
    vi.stubEnv('NODE_ENV', env);
    expect(signedOut('/dev/today')).toBe('http://localhost/login');
  });

  it('opens no other /dev path', () => {
    vi.stubEnv('NODE_ENV', 'development');
    expect(signedOut('/dev/today/x')).toBe('http://localhost/login');
    expect(signedOut('/dev')).toBe('http://localhost/login');
  });
});
