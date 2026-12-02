import { getRedirectUrl, unstable_doesMiddlewareMatch } from 'next/experimental/testing/server';
import { NextRequest } from 'next/server';
import { describe, expect, it } from 'vitest';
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
