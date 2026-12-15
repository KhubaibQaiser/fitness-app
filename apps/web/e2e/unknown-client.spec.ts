import { expect, test, type Page } from '@playwright/test';

/**
 * ADR-0028 O365, on a production build. Every coach page carries `noindex`. A client id that is unknown, or that is
 * another coach's, is a known route whose data loads in the browser: the server answers 200 and the screen shows the
 * coach 404 (the API answers 404 for both, never telling them apart). A real network failure keeps the screen's retry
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

/** Every client route: the deck's four sections, check-in and a saved one, and the four panel routes. */
const CLIENT_ROUTES = [
  '',
  '/journey',
  '/plan',
  '/history',
  '/meal-plan',
  '/check-in',
  '/check-ins/c1',
  '/vitals/new',
  '/goal/new',
  '/dietary',
];

/** Signs the browser in by its hint and stubs the API: `me` answers, `client` decides what a client's reads do. */
const stub = async (page: Page, client: 'missing' | 'offline') => {
  await page
    .context()
    .addCookies([{ name: 'gymos_hint', value: HINT, url: 'http://127.0.0.1:3000' }]);
  await page.route('**/v1/**', (r) => {
    const { pathname } = new URL(r.request().url());
    if (pathname === '/v1/me') return r.fulfill({ json: ME });
    if (pathname.startsWith(`/v1/clients/${ID}`) || pathname === `/v1/clients/${ID}`) {
      return client === 'offline'
        ? r.abort('connectionrefused')
        : r.fulfill({
            status: 404,
            contentType: 'application/problem+json',
            json: { status: 404, code: 'NOT_FOUND', title: 'Client not found' },
          });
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
    expect(new URL(page.url()).pathname).toBe(`/clients/${ID}${route}`);
    expect(await noindex(page)).toContain('noindex, nofollow');
    // The way back works: the 404's own button leaves for Clients.
    await page.getByRole('link', { name: 'View clients' }).click();
    await page.waitForURL((u) => u.pathname === '/clients');
    await expect(page.getByRole('heading', { name: TITLE })).toHaveCount(0);
  });
}

test('a network failure on the client keeps the retry state, not the not-found screen', async ({
  page,
}) => {
  await stub(page, 'offline');
  await page.goto(`/clients/${ID}`);
  await expect(page.getByText(LOAD_ERROR)).toBeVisible({ timeout: 15_000 });
  // The roster beside the page failed too (the stub answers it 404), so scope the button to this note.
  await expect(
    page
      .getByRole('status')
      .filter({ hasText: LOAD_ERROR })
      .getByRole('button', { name: 'Try again' }),
  ).toBeVisible();
  await expect(page.getByRole('heading', { name: TITLE })).toHaveCount(0);
});
