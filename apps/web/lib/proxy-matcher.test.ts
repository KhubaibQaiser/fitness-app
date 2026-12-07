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

describe('the sign-in proxy with a dead session cookie', () => {
  it('removes both session cookies at /signed-out and continues to /login', () => {
    const response = proxy(request('/signed-out', { 'sec-fetch-site': 'same-origin' }));
    expect(getRedirectUrl(response)).toBe('http://localhost/login');
    const cleared = response.headers.getSetCookie().join('\n');
    expect(cleared).toMatch(/gymos_refresh=;[^\n]*Path=\/;[^\n]*Expires=Thu, 01 Jan 1970/);
    expect(cleared).toMatch(/gymos_access=;[^\n]*Path=\/;[^\n]*Expires=Thu, 01 Jan 1970/);
  });

  it('also signs out a browser too old to send sec-fetch-site', () => {
    const response = proxy(request('/signed-out'));
    expect(getRedirectUrl(response)).toBe('http://localhost/login');
    expect(response.headers.getSetCookie()).toHaveLength(2);
  });

  it.each(['cross-site', 'same-site', 'none'])(
    'does not sign out on a %s request (another site, or a typed address)',
    (site) => {
      const response = proxy(request('/signed-out', { 'sec-fetch-site': site }));
      expect(response.headers.getSetCookie()).toEqual([]);
      expect(getRedirectUrl(response)).toBeNull();
    },
  );

  it('still keeps a signed-in visitor off /login', () => {
    expect(getRedirectUrl(proxy(request('/login')))).toBe('http://localhost/');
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
