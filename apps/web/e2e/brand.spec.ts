import { expect, test, type Browser, type Page, type Route } from '@playwright/test';
import {
  BRAND_READ_TIMEOUT_MS,
  COMPILED_BRAND,
  parseTenantBrand,
  storedTenantBrand,
  TENANT_BRAND_STORAGE_KEY,
  TENANT_BRAND_STYLE_ID,
} from '../../../packages/ui/src/theme/tenant-brand';

/**
 * ADR-0028 W4b (Decision 5, O360, O361, O131): the tenant brand at runtime. The head script puts the last
 * stored brand on app routes before paint, or the splash when none is stored; the app reads
 * `/v1/config/public` after load and updates the page and the stored copy; a failed read changes nothing;
 * the public pages show the GymOS default; the server's HTML carries no brand.
 *
 * `/login` and the static HTML need no API and always run. The signed-in `/` needs one: its layout fetches `me`
 * on the server. Those cases skip, saying why, unless the in-memory API and delay proxy of
 * route-skeletons.spec.ts are up (CI's smoke job has none). See scripts/perf/README.md.
 */

const apiUp =
  process.env.E2E_API_DELAY_URL !== undefined && process.env.PILOT_COACH_PASSWORD !== undefined;
const NEEDS_API =
  'needs E2E_API_DELAY_URL (the delay proxy) and PILOT_COACH_PASSWORD (the in-memory API)';

const GREEN = '#16A34A';
const TEAL = '#0F766E';
const keysOf = (hex: string) => storedTenantBrand(parseTenantBrand({ colors: { primary: hex } }));
/** The filled action colour a brand gives light mode: the one the page should show. */
const fillOf = (hex: string) => keysOf(hex).light.actionBg ?? '';
const DEFAULT_FILL = fillOf(COMPILED_BRAND);

const config = (primary: string) => ({
  appName: 'GymOS',
  colors: { primary, accent: '#000000' },
  terminology: {},
});

const HYDRATION_ERROR = /hydrat|#418|#419|#423|#425/i;

type Setup = {
  stored: string | null;
  signedIn: boolean;
  /** The browser's answer to `/v1/config/public`; `hold` keeps it until the test releases it. */
  read: { primary: string } | { status: number } | 'hold';
};

const signIn = async (page: Page) => {
  await page.goto('/login');
  await page.getByRole('textbox', { name: 'Email' }).fill('coach@pilot.local');
  await page.getByPlaceholder('Your password').fill(process.env.PILOT_COACH_PASSWORD as string);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.waitForURL((u) => !u.pathname.startsWith('/login'));
};

/**
 * A light 1440 page with a brand stored (or not), and `/v1/config/public` answered in the browser. Signed in,
 * the coach signs in for real (a fake session clears the query cache mid-read) and the rest of `/v1/*` goes to
 * the API; signed out, the rest of `/v1/*` is a 404, as with no API.
 */
const open = async (browser: Browser, setup: Setup) => {
  const ctx = await browser.newContext({
    colorScheme: 'light',
    viewport: { width: 1440, height: 900 },
  });
  const page = await ctx.newPage();
  const errors: string[] = [];
  const brandLogs: string[] = [];
  page.on('console', (m) => {
    if (m.text().startsWith('Tenant brand (web)')) brandLogs.push(m.text());
    if ((m.type() === 'error' || m.type() === 'warning') && HYDRATION_ERROR.test(m.text()))
      errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(e.message));
  const heldReads: Route[] = [];
  let signingIn = setup.signedIn;
  await page.route('**/v1/**', (r) => {
    const path = new URL(r.request().url()).pathname;
    if (path !== '/v1/config/public' || signingIn)
      return setup.signedIn
        ? r.fallback()
        : r.fulfill({ status: 404, json: { error: 'not in this test' } });
    if (setup.read === 'hold') return void heldReads.push(r);
    if ('status' in setup.read)
      return r.fulfill({ status: setup.read.status, json: { error: 'down' } });
    return r.fulfill({ json: config(setup.read.primary) });
  });
  const stored = setup.stored === null ? null : JSON.stringify(keysOf(setup.stored));
  if (setup.signedIn) {
    await signIn(page);
    // The sign-in page's own read stored the API's brand; start from the case's storage.
    await page.evaluate(
      ([key, value]) =>
        value === null ? localStorage.removeItem(key) : localStorage.setItem(key, value),
      [TENANT_BRAND_STORAGE_KEY, stored] as const,
    );
    signingIn = false;
  } else if (stored !== null)
    await page.addInitScript(([key, value]) => localStorage.setItem(key, value), [
      TENANT_BRAND_STORAGE_KEY,
      stored,
    ] as const);
  return { ctx, page, errors, brandLogs, heldReads };
};

/** Loads `path` with every JS chunk held, so the page is painted but not hydrated; `release` hydrates it. */
const loadUnhydrated = async (page: Page, path: string) => {
  const held: Route[] = [];
  let holding = true;
  await page.route(/\/_next\/static\/chunks\/.+\.js(\?.*)?$/, (r) =>
    holding ? void held.push(r) : r.continue(),
  );
  await page.goto(path, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() =>
    [...document.querySelectorAll('link[rel=stylesheet]')].every(
      (l) => (l as HTMLLinkElement).sheet !== null,
    ),
  );
  expect(held.length, 'no JS chunk was held').toBeGreaterThan(0);
  expect(await isHydrated(page)).toBe(false);
  return async () => {
    holding = false;
    await Promise.all(held.map((r) => r.continue()));
    await page.waitForFunction(() =>
      Object.keys(document).some((k) => k.startsWith('__reactContainer')),
    );
  };
};

const isHydrated = (page: Page) =>
  page.evaluate(() => Object.keys(document).some((k) => k.startsWith('__reactContainer')));

/** The brand on screen: the filled action colour on `<html>`, and whether the brand or the splash is on. */
const brand = (page: Page) =>
  page.evaluate(() => {
    const root = document.documentElement;
    return {
      fill: getComputedStyle(root).getPropertyValue('--actionBg').trim().toUpperCase(),
      on: root.hasAttribute('data-tenant-brand'),
      splash: root.hasAttribute('data-brand-pending'),
      splashDrawn: document.querySelector('.brand-splash')?.checkVisibility() ?? false,
    };
  });

const storedOn = (page: Page) =>
  page.evaluate((key) => localStorage.getItem(key), TENANT_BRAND_STORAGE_KEY);

test.describe('the public pages (no API)', () => {
  for (const stored of [GREEN, null])
    test(`/login shows the GymOS default with ${stored === null ? 'nothing' : 'a brand'} stored, before and after hydration`, async ({
      browser,
    }) => {
      const { ctx, page, errors } = await open(browser, {
        stored,
        signedIn: false,
        read: { primary: GREEN },
      });
      try {
        const release = await loadUnhydrated(page, '/login');
        const expected = { fill: DEFAULT_FILL, on: false, splash: false, splashDrawn: false };
        expect(await brand(page)).toEqual(expected);
        await release();
        await page.waitForLoadState('load');
        // The read lands and is stored, but the login page stays brand-agnostic (O361).
        await expect.poll(() => storedOn(page)).toBe(JSON.stringify(keysOf(GREEN)));
        expect(await brand(page)).toEqual(expected);
        expect(errors).toEqual([]);
      } finally {
        await ctx.close();
      }
    });

  test('the static HTML carries no brand: no brand read at build or render', async ({
    request,
  }) => {
    const res = await request.get('/login', { maxRedirects: 0 });
    expect(res.status()).toBe(200);
    const html = await res.text();
    expect(html).not.toMatch(new RegExp(`<style[^>]*id="${TENANT_BRAND_STYLE_ID}"`));
    expect(html).not.toMatch(/--actionBg:#[0-9A-F]{6} !important/i);
    // The head script's brand step is there, to run in the browser.
    expect(html).toContain('data-brand-pending');
  });
});

test.describe('the app routes (signed in)', () => {
  test.skip(!apiUp, NEEDS_API);

  test('a stored brand is on screen before hydration, and stays after it', async ({ browser }) => {
    const { ctx, page, errors } = await open(browser, {
      stored: GREEN,
      signedIn: true,
      read: { primary: GREEN },
    });
    try {
      const release = await loadUnhydrated(page, '/');
      const expected = { fill: fillOf(GREEN), on: true, splash: false, splashDrawn: false };
      expect(await brand(page)).toEqual(expected);
      await release();
      await page.waitForLoadState('load');
      expect(await brand(page)).toEqual(expected);
      expect(errors).toEqual([]);
    } finally {
      await ctx.close();
    }
  });

  test('with nothing stored the splash covers the app until the read returns; the default never paints in the app', async ({
    browser,
  }) => {
    const { ctx, page, heldReads } = await open(browser, {
      stored: null,
      signedIn: true,
      read: 'hold',
    });
    try {
      // The colour on screen at the moment the splash lifts.
      // It watches the document, not <html>: an init script runs before <html> exists.
      await page.addInitScript(() => {
        new MutationObserver(() => {
          const root = document.documentElement;
          if (!root.hasAttribute('data-brand-pending') && !('liftedWith' in window))
            Reflect.set(
              window,
              'liftedWith',
              getComputedStyle(root).getPropertyValue('--actionBg').trim().toUpperCase(),
            );
        }).observe(document, {
          attributes: true,
          subtree: true,
          attributeFilter: ['data-brand-pending'],
        });
      });
      const release = await loadUnhydrated(page, '/');
      expect(await brand(page)).toMatchObject({ splash: true, splashDrawn: true, on: false });
      await release();
      await expect.poll(() => heldReads.length).toBeGreaterThan(0);
      // Hydrated, the read still out: the splash stays.
      expect(await brand(page)).toMatchObject({ splash: true, splashDrawn: true });
      await Promise.all(heldReads.map((r) => r.fulfill({ json: config(GREEN) })));
      await expect
        .poll(() => brand(page))
        .toEqual({
          fill: fillOf(GREEN),
          on: true,
          splash: false,
          splashDrawn: false,
        });
      expect(await page.evaluate(() => Reflect.get(window, 'liftedWith'))).toBe(fillOf(GREEN));
      expect(await storedOn(page)).toBe(JSON.stringify(keysOf(GREEN)));
    } finally {
      await ctx.close();
    }
  });

  test('a read that never answers lifts the splash at the 2 s cap, showing the default and storing nothing', async ({
    browser,
  }) => {
    const { ctx, page, brandLogs } = await open(browser, {
      stored: null,
      signedIn: true,
      read: 'hold',
    });
    try {
      await page.goto('/', { waitUntil: 'domcontentloaded' });
      expect(await brand(page)).toMatchObject({ splash: true });
      await expect
        .poll(() => brand(page), { timeout: BRAND_READ_TIMEOUT_MS + 1500 })
        .toEqual({ fill: DEFAULT_FILL, on: false, splash: false, splashDrawn: false });
      expect(brandLogs).toContain(
        `Tenant brand (web): no brand within ${BRAND_READ_TIMEOUT_MS} ms; showing the GymOS default, nothing stored`,
      );
      expect(await storedOn(page)).toBeNull();
    } finally {
      await ctx.close();
    }
  });

  test('a changed brand shows on the next load', async ({ browser }) => {
    const { ctx, page } = await open(browser, {
      stored: GREEN,
      signedIn: true,
      read: { primary: TEAL },
    });
    try {
      await page.goto('/');
      await expect.poll(() => storedOn(page)).toBe(JSON.stringify(keysOf(TEAL)));
      const release = await loadUnhydrated(page, '/');
      expect(await brand(page)).toMatchObject({ fill: fillOf(TEAL), on: true });
      await release();
    } finally {
      await ctx.close();
    }
  });

  test('a failing read keeps the last brand', async ({ browser }) => {
    const { ctx, page, brandLogs } = await open(browser, {
      stored: GREEN,
      signedIn: true,
      read: { status: 503 },
    });
    try {
      await page.goto('/');
      await expect.poll(() => brandLogs.length, { timeout: 15_000 }).toBeGreaterThan(0);
      expect(brandLogs[0]).toMatch(/failed: .*; keeping the brand on the page$/);
      expect(await brand(page)).toMatchObject({ fill: fillOf(GREEN), on: true, splash: false });
      expect(await storedOn(page)).toBe(JSON.stringify(keysOf(GREEN)));
    } finally {
      await ctx.close();
    }
  });

  test('sign-out keeps the stored brand, and the login page shows the default', async ({
    browser,
  }) => {
    const { ctx, page } = await open(browser, {
      stored: GREEN,
      signedIn: true,
      read: { primary: GREEN },
    });
    try {
      const stored = JSON.stringify(keysOf(GREEN));
      await page.goto('/settings');
      await page.getByRole('button', { name: 'Sign out', exact: true }).click();
      await page.waitForURL((u) => u.pathname.startsWith('/login'));
      expect(await storedOn(page)).toBe(stored);
      expect(await brand(page)).toMatchObject({ fill: DEFAULT_FILL, on: false, splash: false });
    } finally {
      await ctx.close();
    }
  });
});
