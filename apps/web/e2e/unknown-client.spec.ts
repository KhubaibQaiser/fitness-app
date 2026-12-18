import { expect, test, type Page } from '@playwright/test';

/**
 * ADR-0028 O365, on a production build. Every coach page carries `noindex`. A client id that is unknown, or that is
 * another coach's, is a known route whose data loads in the browser: the server answers 200 and the coach 404 is drawn in place of
 * the screen (the API answers 404 for both, never telling them apart). A real network failure keeps the screen's retry
 * state. The API is stubbed in the browser, so CI runs this without one.
 */

const nowS = () => Math.floor(Date.now() / 1000);
const HINT = `${nowS() + 900}.${nowS() + 86_400}`;
const COOKIE = `gymos_refresh=x; gymos_access=x; gymos_hint=${HINT}`;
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
const ID = '00000000-0000-7000-8000-000000000000';
const TITLE = "This screen isn't on the roster";
const LOAD_ERROR = "Can't load this client";

const PANEL_ROUTES = ['/plan/classic', '/vitals/new', '/goal/new', '/dietary'];

/** Every client route: the deck's four sections, check-in and a saved one, and the four panel routes. */
const CLIENT_ROUTES = [
  '',
  '/journey',
  '/plan',
  '/plan/classic',
  '/history',
  '/meal-plan',
  '/check-in',
  '/check-ins/c1',
  '/vitals/new',
  '/goal/new',
  '/dietary',
];

type Mode =
  | 'missing'
  | 'malformed'
  | 'offline'
  | 'server-error'
  | 'no-coach'
  | 'real-client'
  | 'malformed-check-in';

const problem = (
  status: number,
  code: string,
  title: string,
  errors?: { pointer: string; detail: string }[],
) => ({
  status,
  contentType: 'application/problem+json',
  json: { status, code, title, ...(errors === undefined ? {} : { errors }) },
});

/**
 * Signs the browser in by its hint and stubs the API: `me` answers, and `mode` decides what the client's reads do.
 * `real-client`: the client is real (its reads are pending), and a saved check-in is unknown (404).
 */
const stub = async (page: Page, mode: Mode) => {
  await page
    .context()
    .addCookies([{ name: 'gymos_hint', value: HINT, url: 'http://127.0.0.1:3000' }]);
  await page.route('**/v1/**', (r) => {
    const { pathname } = new URL(r.request().url());
    if (pathname === '/v1/me') return r.fulfill({ json: ME });
    if (mode === 'real-client' && pathname.startsWith('/v1/check-ins/'))
      return r.fulfill(problem(404, 'NOT_FOUND', 'Resource not found'));
    if (mode === 'malformed-check-in' && pathname.startsWith('/v1/check-ins/'))
      return r.fulfill(
        problem(422, 'VALIDATION_FAILED', 'Request validation failed', [
          { pointer: '#/id', detail: 'Invalid UUID' },
        ]),
      );
    // The client's own reads are still on their way (never answered): only the saved check-in's 404 is under test.
    if (
      (mode === 'real-client' || mode === 'malformed-check-in') &&
      pathname.startsWith('/v1/clients/')
    )
      return;
    if (pathname.startsWith(`/v1/clients/${ID}`)) {
      if (mode === 'offline') return r.abort('connectionrefused');
      if (mode === 'server-error') return r.fulfill(problem(500, 'INTERNAL', 'Server error'));
      if (mode === 'no-coach')
        return r.fulfill(problem(403, 'COACH_REQUIRED', 'This action requires a coach account'));
      return mode === 'malformed'
        ? r.fulfill(
            problem(422, 'VALIDATION_FAILED', 'Request validation failed', [
              { pointer: '#/clientId', detail: 'Invalid UUID' },
            ]),
          )
        : r.fulfill(problem(404, 'NOT_FOUND', 'Resource not found'));
    }
    return r.fulfill({ status: 404, json: { error: 'not in this test' } });
  });
};

const noindex = (page: Page) =>
  page
    .locator('meta[name="robots"]')
    .evaluateAll((tags) => tags.map((t) => t.getAttribute('content')));

for (const path of ['/', '/clients', '/clients/c1', '/clients/c1/plan', '/tools', '/settings']) {
  test(`a coach page, ${path}, carries noindex in its HTML`, async ({ request }) => {
    const res = await request.get(path, { headers: { cookie: COOKIE }, maxRedirects: 0 });
    expect(await res.text()).toMatch(/<meta name="robots" content="noindex, nofollow"/);
  });
}

for (const route of CLIENT_ROUTES) {
  test(`an unknown client id on /clients/{id}${route} answers 200, noindex, and shows the not-found screen`, async ({
    page,
  }) => {
    await stub(page, 'missing');
    const res = await page.goto(`/clients/${ID}${route}`);
    expect(res?.status()).toBe(200);
    await expect(page.getByRole('heading', { name: TITLE })).toBeVisible();
    await expect(page.getByText(LOAD_ERROR)).toHaveCount(0);
    // On the old panel routes the 404 draws inside the panel, under its top bar (until they are Glass Deck).
    await expect(page.getByRole('banner')).toHaveCount(PANEL_ROUTES.includes(route) ? 1 : 0);
    // One main landmark, whichever frame draws it.
    await expect(page.getByRole('main')).toHaveCount(1);
    expect(new URL(page.url()).pathname).toBe(`/clients/${ID}${route}`);
    expect(await noindex(page)).toContain('noindex, nofollow');
    // The way back works: the 404's own button leaves for Clients.
    await page.getByRole('link', { name: 'View clients' }).click();
    await page.waitForURL((u) => u.pathname === '/clients');
    await expect(page.getByRole('heading', { name: TITLE })).toHaveCount(0);
  });
}

// Only the id failing is "not found": every other failure keeps the screen and its retry state.
for (const [mode, name] of [
  ['offline', 'a network failure'],
  ['server-error', 'a 500'],
  ['no-coach', 'a 403 COACH_REQUIRED'],
] as const) {
  test(`${name} on the client keeps the retry state, not the not-found screen`, async ({
    page,
  }) => {
    await stub(page, mode);
    await page.goto(`/clients/${ID}`);
    await expect(page.getByText(LOAD_ERROR)).toBeVisible({ timeout: 20_000 });
    // The roster beside the page failed too (the stub answers it 404), so scope the button to this note.
    await expect(
      page
        .getByRole('status')
        .filter({ hasText: LOAD_ERROR })
        .getByRole('button', { name: 'Try again' }),
    ).toBeVisible();
    await expect(page.getByRole('heading', { name: TITLE })).toHaveCount(0);
  });
}

test('a malformed client id (422 on clientId) shows the not-found screen', async ({ page }) => {
  await stub(page, 'malformed');
  const reads: string[] = [];
  page.on('request', (r) => {
    if (new URL(r.url()).pathname === `/v1/clients/${ID}`) reads.push(r.url());
  });
  const res = await page.goto(`/clients/${ID}`);
  expect(res?.status()).toBe(200);
  await expect(page.getByRole('heading', { name: TITLE })).toBeVisible();
  // An invalid id is not retried: the same request would get the same answer, and the screen would wait on it.
  expect(reads).toHaveLength(1);
  await expect(page.getByText(LOAD_ERROR)).toHaveCount(0);
});

test('an unknown saved check-in on a real client shows the not-found screen', async ({ page }) => {
  await stub(page, 'real-client');
  await page.goto(`/clients/${ID}/check-ins/${ID}`);
  await expect(page.getByRole('heading', { name: TITLE })).toBeVisible();
});

test('a malformed check-in id (422 on id) shows the not-found screen', async ({ page }) => {
  await stub(page, 'malformed-check-in');
  await page.goto(`/clients/${ID}/check-ins/${ID}`);
  await expect(page.getByRole('heading', { name: TITLE })).toBeVisible();
});

// The 404 inside the old panel sits in the area under the top bar: the panel's `main` runs under the bar, so the
// screen's own area starts below it and clears nothing twice (the window placement would sit off-centre).
// `centred`: the column fits the area under the bar and is centred in it; `scrolls`: it is taller and scrolls.
const VIEWPORTS = [
  { name: '390x844', width: 390, height: 844, expects: 'centred' },
  { name: '1440x900', width: 1440, height: 900, expects: 'centred' },
  { name: '844x390 landscape', width: 844, height: 390, expects: 'scrolls' },
] as const;
for (const vp of VIEWPORTS) {
  test(`the panel 404 is ${vp.expects} under the top bar at ${vp.name}`, async ({ page }) => {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await stub(page, 'missing');
    await page.goto(`/clients/${ID}/dietary`);
    await expect(page.getByRole('heading', { name: TITLE })).toBeVisible();
    // Wait until the title has appeared (auto-waiting, no fixed delay). The column's box, which is what is measured,
    // is not moved by the entrance's transforms, so later parts still easing in cannot skew it.
    await expect(page.getByRole('heading', { name: TITLE })).toHaveCSS('opacity', '1');
    const m = await page.evaluate(() => {
      const box = (e: Element) => e.getBoundingClientRect();
      const title = document.querySelector('#gd-not-found-title') as HTMLElement;
      const area = title.closest('[role=region]') as HTMLElement;
      const main = area.closest('main, [role=main]') as HTMLElement;
      const bar = (document.querySelector('[role=banner]') as HTMLElement).getBoundingClientRect();
      // The column the area centres: the deck, the words and the buttons (the screen's own spacing is inside it).
      const column = box(title.parentElement as Element);
      const { top, bottom, left, right } = column;
      return {
        barBottom: bar.bottom,
        mainBox: { left: box(main).left, right: box(main).right, bottom: box(main).bottom },
        top,
        bottom,
        left,
        right,
      };
    });
    const areaTop = m.barBottom;
    const dx = (m.left + m.right) / 2 - (m.mainBox.left + m.mainBox.right) / 2;
    expect(Math.abs(dx)).toBeLessThanOrEqual(2);
    const fits = m.bottom - m.top <= m.mainBox.bottom - areaTop;
    // The viewport's declared outcome first, so a regression cannot fall through to the other branch.
    expect(fits ? 'centred' : 'scrolls').toBe(vp.expects);
    if (fits) {
      const dy = (m.top + m.bottom) / 2 - (areaTop + m.mainBox.bottom) / 2;
      expect(Math.abs(dy)).toBeLessThanOrEqual(2);
    } else {
      // A short window scrolls: the start of the content clears the bar and its end reaches the area's end.
      const reach = await page.evaluate(() => {
        const area = (document.querySelector('#gd-not-found-title') as HTMLElement).closest(
          '[role=region]',
        ) as HTMLElement;
        const sc = [area, ...area.querySelectorAll('*')].find(
          (e) =>
            e.scrollHeight > e.clientHeight + 2 &&
            /auto|scroll/.test(getComputedStyle(e).overflowY),
        ) as HTMLElement;
        const bar = (document.querySelector('[role=banner]') as HTMLElement).getBoundingClientRect()
          .bottom;
        const first = (document.querySelector('#gd-not-found-title') as HTMLElement)
          .previousElementSibling as Element;
        const last = area.querySelectorAll('[role=link]');
        sc.scrollTop = 0;
        const startGap = first.getBoundingClientRect().top - bar;
        sc.scrollTop = sc.scrollHeight;
        // Against the panel's `main` (the dock sits below it), not the window.
        const main = area.closest('main, [role=main]') as HTMLElement;
        const endGap =
          main.getBoundingClientRect().bottom -
          last[last.length - 1]!.getBoundingClientRect().bottom;
        return { startGap, endGap };
      });
      expect(reach.startGap).toBeGreaterThanOrEqual(-2);
      expect(reach.endGap).toBeGreaterThanOrEqual(-2);
    }
  });
}
