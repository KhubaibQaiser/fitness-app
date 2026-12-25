import { expect, test, type BrowserContext, type Page } from '@playwright/test';

/**
 * Signed-in and signed-out routing (ADR-0028 Decision 2, W2), on a production build. The head script reads the
 * `gymos_hint` cookie before paint: a page with no live hint goes to /login, /login with one goes to /, and the
 * wrong screen never paints. Every frame is recorded from the first one, so a flash fails the test, not only a
 * wrong final URL.
 *
 * Most cases set the hint cookie directly and need no API, so CI runs them. The signed-in round trip through the
 * real sign-in and sign-out needs the in-memory API and skips, saying why, without it (same pattern as
 * route-skeletons.spec.ts; see scripts/perf/README.md).
 */

const apiUp =
  process.env.E2E_API_DELAY_URL !== undefined && process.env.PILOT_COACH_PASSWORD !== undefined;
const NEEDS_API =
  'needs E2E_API_DELAY_URL (the delay proxy) and PILOT_COACH_PASSWORD (the in-memory API)';

const nowS = () => Math.floor(Date.now() / 1000);

/** The hint states that read as signed out (ADR-0029 Z3, Z5). */
const SIGNED_OUT_HINTS: { name: string; value: string | null }[] = [
  { name: 'no hint', value: null },
  { name: 'a signed-out hint', value: 'signed-out' },
  { name: 'an expired session', value: `${nowS() - 900}.${nowS() - 60}` },
  { name: 'a malformed hint', value: 'garbage' },
];

/** Live by its session expiry; the access expiry may already be past (the client refreshes on its own). */
const LIVE_HINTS: { name: string; value: string }[] = [
  { name: 'a live hint', value: `${nowS() + 900}.${nowS() + 86_400}` },
  { name: 'an expired access token in a live session', value: `${nowS() - 60}.${nowS() + 86_400}` },
];

const ME = {
  userId: 'coach-a',
  name: 'Coach',
  email: null,
  orgName: 'Org',
  locale: 'en-PK',
  unitPref: 'metric',
  unitPrefs: {},
  defaultCountry: 'PK',
  currencyPref: 'PKR',
  roles: ['coach'],
};

type Frame = { path: string; painted: boolean };

/**
 * Records every animation frame of every document in this tab (in sessionStorage, which survives the head script's
 * `location.replace`). `painted`: the body has content and the page is not hidden, so the frame shows a screen.
 */
const recordFrames = (ctx: BrowserContext) =>
  ctx.addInitScript(() => {
    const tick = () => {
      const frames = JSON.parse(sessionStorage.getItem('e2e.frames') ?? '[]') as Frame[];
      frames.push({
        path: location.pathname,
        painted:
          (document.body?.childElementCount ?? 0) > 0 &&
          document.documentElement.style.visibility !== 'hidden',
      });
      sessionStorage.setItem('e2e.frames', JSON.stringify(frames));
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });

const paintedPaths = async (page: Page) => [
  ...new Set(
    (
      JSON.parse(
        (await page.evaluate(() => sessionStorage.getItem('e2e.frames'))) ?? '[]',
      ) as Frame[]
    )
      .filter((f) => f.painted)
      .map((f) => f.path),
  ),
];

const withHint = async (
  ctx: BrowserContext,
  baseURL: string | undefined,
  value: string | null,
): Promise<void> => {
  if (value !== null) await ctx.addCookies([{ name: 'gymos_hint', value, url: baseURL as string }]);
};

/** Opens `path` and waits until the page has painted at `lands`. */
const open = async (page: Page, path: string, lands: string) => {
  await page.route('**/v1/**', (r) =>
    new URL(r.request().url()).pathname === '/v1/me'
      ? r.fulfill({ json: ME })
      : r.fulfill({ status: 404, json: { error: 'not in this test' } }),
  );
  await page.goto(path);
  await page.waitForURL((u) => u.pathname === lands);
  await expect.poll(() => paintedPaths(page)).toContain(lands);
};

for (const hint of SIGNED_OUT_HINTS) {
  for (const path of ['/', '/clients', '/settings']) {
    test(`signed out (${hint.name}): ${path} lands on /login with no coach-shell paint`, async ({
      browser,
      baseURL,
    }) => {
      const ctx = await browser.newContext();
      try {
        await withHint(ctx, baseURL, hint.value);
        await recordFrames(ctx);
        const page = await ctx.newPage();
        await open(page, path, '/login');
        expect(await paintedPaths(page)).toEqual(['/login']);
        await expect(page.getByRole('textbox', { name: 'Email' })).toBeVisible();
      } finally {
        await ctx.close();
      }
    });
  }

  test(`signed out (${hint.name}): /login stays, with no redirect loop`, async ({
    browser,
    baseURL,
  }) => {
    const ctx = await browser.newContext();
    try {
      await withHint(ctx, baseURL, hint.value);
      await recordFrames(ctx);
      const page = await ctx.newPage();
      const navigations: string[] = [];
      // Document loads only: the router's own history updates on the same document are not a redirect.
      page.on('request', (r) => {
        if (r.isNavigationRequest() && r.frame() === page.mainFrame())
          navigations.push(new URL(r.url()).pathname);
      });
      await open(page, '/login', '/login');
      await page.waitForLoadState('load');
      expect(navigations).toEqual(['/login']);
      expect(await paintedPaths(page)).toEqual(['/login']);
    } finally {
      await ctx.close();
    }
  });
}

for (const hint of LIVE_HINTS) {
  for (const path of ['/login', '/signup', '/forgot-password']) {
    test(`signed in (${hint.name}): ${path} lands on / with no ${path} paint`, async ({
      browser,
      baseURL,
    }) => {
      const ctx = await browser.newContext();
      try {
        await withHint(ctx, baseURL, hint.value);
        await recordFrames(ctx);
        const page = await ctx.newPage();
        await open(page, path, '/');
        expect(await paintedPaths(page)).toEqual(['/']);
      } finally {
        await ctx.close();
      }
    });
  }
}

// A live hint with no session cookie (the cookie expired or was cleared while the hint lived on). The coach layout
// draws the shell for every address, `/v1` answers 401, the refresh fails, and the coach is signed out to /login
// (ADR-0030, issue 467, W3).
test('a live hint with no session cookie ends on /login through the shell', async ({
  browser,
  baseURL,
}) => {
  const ctx = await browser.newContext();
  try {
    await withHint(ctx, baseURL, LIVE_HINTS[0].value);
    const page = await ctx.newPage();
    await page.route('**/v1/**', (r) =>
      r.fulfill({ status: 401, json: { error: 'unauthorized' } }),
    );
    await page.goto('/');
    await page.waitForURL((u) => u.pathname === '/login');
    await expect(page.getByRole('textbox', { name: 'Email' })).toBeVisible();
  } finally {
    await ctx.close();
  }
});

// A signed-out visit to an unknown coach path ends on /login (O357). Its 404 is Next's pre-stream error document,
// which has no head script, so here a failed refresh moves it, after the 404 paints; W4 adds the 404 route's
// `loading.tsx`, which serves the prerendered shell with the head script, and tightens this to "no paint" (O368).
test('signed out: an unknown coach path ends on /login', async ({ page }) => {
  await page.route('**/v1/**', (r) => r.fulfill({ status: 401, json: { error: 'unauthorized' } }));
  await page.goto('/no/such/page');
  await page.waitForURL((u) => u.pathname === '/login');
  await expect(page.getByRole('textbox', { name: 'Email' })).toBeVisible();
});

// An unknown address under a public auth page is the public 404: no coach shell, no redirect to /login, no API call.
for (const path of ['/login/missing', '/signup/x', '/forgot-password/x']) {
  test(`signed out: ${path} shows the 404 with no coach shell and no session call`, async ({
    page,
  }) => {
    const calls: string[] = [];
    page.on('request', (r) => {
      const { pathname } = new URL(r.url());
      // The public config is the root provider's, read for every visitor; nothing here needs a session.
      if (pathname.startsWith('/v1/') && pathname !== '/v1/config/public') calls.push(pathname);
    });
    await page.goto(path);
    await expect(page.getByText("This screen isn't on the roster")).toBeVisible();
    await page.waitForTimeout(1000);
    expect(new URL(page.url()).pathname).toBe(path);
    await expect(page.locator('[aria-label="Main"]')).toHaveCount(0);
    expect(calls).toEqual([]);
  });
}

// A hard load of `/` signed in: the shell draws from the HTML alone, then Today's request arrives from the
// browser (W3). The shell no longer fetches `/v1/me` (ADR-0030 removed that guard).
test('a hard load of / draws the shell before today answers', async ({ browser, baseURL }) => {
  const ctx = await browser.newContext();
  try {
    await withHint(ctx, baseURL, LIVE_HINTS[0].value);
    const page = await ctx.newPage();
    let todayAnswered = false;
    await page.route('**/v1/**', async (r) => {
      if (new URL(r.request().url()).pathname !== '/v1/today')
        return r.fulfill({ status: 404, json: { error: 'not in this test' } });
      await new Promise((done) => setTimeout(done, 2000));
      todayAnswered = true;
      return r.fulfill({ json: ME });
    });
    await page.goto('/');
    await page.waitForSelector('[aria-label="Main"]', { state: 'visible', timeout: 1500 });
    expect(todayAnswered).toBe(false);
    await expect.poll(() => todayAnswered).toBe(true);
    await expect(page.locator('[aria-label="Main"]').first()).toBeVisible();
    expect(new URL(page.url()).pathname).toBe('/');
  } finally {
    await ctx.close();
  }
});

test.describe('the server gates nothing and clears nothing', () => {
  // A router prefetch, an RSC fetch and a plain GET; none may end a session (probe P7, ADR-0029 Z5).
  const FETCHES: Record<string, string>[] = [
    { rsc: '1', 'next-router-prefetch': '1' },
    { rsc: '1' },
    {},
  ];
  const COOKIE = `gymos_refresh=x; gymos_access=x; gymos_hint=${nowS() + 900}.${nowS() + 86_400}`;

  for (const path of ['/', '/clients', '/login', '/signed-out', '/nope']) {
    test(`a GET of ${path} sets no cookie, as a prefetch, an RSC fetch or a load`, async ({
      request,
    }) => {
      for (const headers of FETCHES) {
        const res = await request.get(path, {
          headers: { ...headers, cookie: COOKIE },
          maxRedirects: 0,
        });
        // With no API reachable none of these may be a server error either: the coach layout reads nothing (W3).
        expect(res.status()).toBeLessThan(500);
        expect(res.headersArray().filter((h) => h.name.toLowerCase() === 'set-cookie')).toEqual([]);
      }
    });
  }

  // A failed sign-out leaves the refresh cookie behind with the hint marked `signed-out`. With the API down, `/`
  // used to be a 500 (the layout's server read threw); the layout makes no API call now (issue 467, W3).
  test('after a failed sign-out with the API down, / is not a server error', async ({
    request,
  }) => {
    const res = await request.get('/', {
      headers: { cookie: 'gymos_refresh=x; gymos_hint=signed-out' },
      maxRedirects: 0,
    });
    expect(res.status()).toBeLessThan(500);
  });

  test('/signed-out only continues to /login', async ({ request }) => {
    const res = await request.get('/signed-out', { maxRedirects: 0 });
    expect(res.status()).toBe(307);
    expect(new URL(res.headers().location as string, 'http://x').pathname).toBe('/login');
  });

  // ADR-0028 O365: nothing waits around the coach pages, so `notFound()` runs before the response starts and an
  // unknown path answers 404, signed in or not, under a tab's path or not. The 404 screen is still the shell's.
  for (const path of ['/no/such/page', '/clients/c1/nope', '/tools/nope']) {
    test(`a GET of the unknown ${path} answers HTTP 404, noindex`, async ({ request }) => {
      for (const cookie of [COOKIE, undefined]) {
        const res = await request.get(path, {
          ...(cookie === undefined ? {} : { headers: { cookie } }),
          maxRedirects: 0,
        });
        expect(res.status()).toBe(404);
        expect(await res.text()).toMatch(/<meta name="robots" content="noindex"/);
      }
    });
  }

  // O365's other half: an unknown or foreign client id is a known route whose data loads in the browser, so the
  // server answers 200 and the screen shows the coach 404 (unknown-client.spec.ts); only Proxy could check an id
  // per request (rejected).
  for (const path of ['/clients/not-a-real-id', '/clients/not-a-real-id/progress']) {
    test(`a GET of ${path}, an unknown client id, answers HTTP 200`, async ({ request }) => {
      const res = await request.get(path, { headers: { cookie: COOKIE }, maxRedirects: 0 });
      expect(res.status()).toBe(200);
    });
  }

  // The service worker must register while signed out (probe P6), and a page's files must load on /login.
  for (const path of [
    '/sw.js',
    '/icon.png',
    '/favicon.ico',
    '/robots.txt',
    '/manifest.webmanifest',
    '/',
  ]) {
    test(`a signed-out GET of ${path} is never redirected`, async ({ request }) => {
      const res = await request.get(path, { maxRedirects: 0 });
      expect(res.status() < 300 || res.status() >= 400, `${res.status()}`).toBe(true);
    });
  }
});

test('signed in through the real API: /login lands on /, and after sign-out / lands on /login', async ({
  page,
}) => {
  test.skip(!apiUp, NEEDS_API);
  await page.goto('/login');
  await page.getByRole('textbox', { name: 'Email' }).fill('coach@pilot.local');
  await page.getByPlaceholder('Your password').fill(process.env.PILOT_COACH_PASSWORD as string);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.waitForURL((u) => u.pathname === '/');

  await page.context().addInitScript(() => sessionStorage.removeItem('e2e.frames'));
  await recordFrames(page.context());
  await page.goto('/login');
  await page.waitForURL((u) => u.pathname === '/');
  await expect.poll(() => paintedPaths(page)).toContain('/');
  expect(await paintedPaths(page)).toEqual(['/']);

  const res = await page.request.post('/v1/auth/logout', {
    headers: { 'sec-fetch-site': 'same-origin' },
  });
  expect(res.ok()).toBe(true);
  await page.goto('/clients');
  await page.waitForURL((u) => u.pathname === '/login');
  await expect(page.getByRole('textbox', { name: 'Email' })).toBeVisible();
});
