import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test, type APIResponse } from '@playwright/test';

/**
 * ADR-0028 W4, a CI gate (the smoke job runs every spec here on the production build): every coach route and the
 * public pages are served from the build's prerender (fully static, or a static shell with holes), the coach shell
 * is in that HTML (its `main`, and the head script that sets the theme and gates the route before paint), no coach
 * page is indexable, an unknown path answers HTTP 404 with the same shell (O365, O368), and a client page's HTML does
 * not depend on the client id (one shell for every id, so a CDN can cache it without the id in the key). Plain HTTP
 * reads, no browser and no API.
 */

// One concrete path per page of the `app/(coach)` folder, read from the folder so a new page joins the gate on its own:
// route groups `(x)` leave the path, `[clientId]` and `[checkInId]` take made-up ids, the `[...missing]` catch-all is the
// 404 below, and `/settings/nutrition` is a redirect, tested on its own. An id that names no client is still a known
// route: 200 with `noindex`, and the screen draws its own not-found state (O365).
const COACH_DIR = join(__dirname, '..', 'app', '(coach)');
const IDS: Record<string, string> = { '[clientId]': 'c-1', '[checkInId]': 'k-1' };
const OTHER_COACH_PAGES = ['/settings/nutrition'];
const pagePaths = (dir: string, segments: string[]): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (entry.isFile()) return entry.name === 'page.tsx' ? [`/${segments.join('/')}`] : [];
    if (!entry.isDirectory() || entry.name.startsWith('[...')) return [];
    const isGroup = entry.name.startsWith('(') && entry.name.endsWith(')');
    return pagePaths(
      join(dir, entry.name),
      isGroup ? segments : [...segments, IDS[entry.name] ?? entry.name],
    );
  });
const COACH_ROUTES = pagePaths(COACH_DIR, [])
  .filter((path) => !OTHER_COACH_PAGES.includes(path))
  .sort();
// No coach route matches these: the `(viewport)` catch-all answers, under a deck prefix and a panel prefix alike.
const UNKNOWN_PATHS = ['/no/such/page', '/clients/c-1/nope', '/tools/nope', '/settings/x/y'];
const PUBLIC_ROUTES = ['/login', '/signup', '/forgot-password'];

// Next sets this header only on a response built from a prerendered (static or partial) shell.
const expectPrerendered = (res: APIResponse, path: string) =>
  expect(res.headers()['x-nextjs-prerender'], `${path} was rendered per request`).toBeDefined();

// The coach shell in the HTML itself, not only after hydration.
const expectCoachShell = (html: string) => {
  // Next's pre-stream error document has neither the frame nor the head script.
  expect(html).not.toContain('id="__next_error__"');
  expect(html).toContain('role="main"');
  // The head script (`themeBootstrapScript`): it reads the theme cookie by this name before paint.
  expect(html).toContain('gymos\\.themePreference');
  expect(html).toMatch(/<meta name="robots" content="noindex, nofollow"\/?>/);
};

// A broken walk would run no test and pass, so the list is checked against the routes that must be in it.
test('the coach routes are read from the app folder', () => {
  expect(COACH_ROUTES).toEqual(
    expect.arrayContaining([
      '/',
      '/clients',
      '/clients/c-1',
      '/clients/c-1/check-ins/k-1',
      '/tools/targets',
    ]),
  );
  expect(COACH_ROUTES.every((path) => !path.includes('(') && !path.includes('['))).toBe(true);
});

for (const path of COACH_ROUTES) {
  test(`${path} is served from the build's prerender, with the coach shell`, async ({
    request,
  }) => {
    const res = await request.get(path, { maxRedirects: 0 });
    expect(res.status()).toBe(200);
    expectPrerendered(res, path);
    expectCoachShell(await res.text());
  });
}

for (const path of UNKNOWN_PATHS) {
  test(`${path} answers 404 with the prerendered coach shell`, async ({ request }) => {
    const res = await request.get(path, { maxRedirects: 0 });
    expect(res.status()).toBe(404);
    expectPrerendered(res, path);
    expectCoachShell(await res.text());
  });
}

for (const path of PUBLIC_ROUTES) {
  test(`${path} is served from the build's prerender`, async ({ request }) => {
    const res = await request.get(path, { maxRedirects: 0 });
    expect(res.status()).toBe(200);
    expectPrerendered(res, path);
  });

  test(`${path}/nope answers 404`, async ({ request }) => {
    expect((await request.get(`${path}/nope`, { maxRedirects: 0 })).status()).toBe(404);
  });
}

// `/settings/nutrition` is an old path that only redirects to /tools/targets: its prerender is the redirect.
test('/settings/nutrition is a prerendered redirect to /tools/targets', async ({ request }) => {
  const res = await request.get('/settings/nutrition', { maxRedirects: 0 });
  expect(res.status()).toBe(307);
  expect(res.headers()['location']).toBe('/tools/targets');
  expectPrerendered(res, '/settings/nutrition');
});

// The add-client form draws Tamagui's Popover (date of birth), whose styled context read Math.random() until the
// @tamagui/web patch: the prerender refused it. Fully static now, so it is served as a build-time hit.
test('/clients/new is fully prerendered, the date field included', async ({ request }) => {
  const res = await request.get('/clients/new', { maxRedirects: 0 });
  expect(res.status()).toBe(200);
  expect(res.headers()['x-nextjs-cache']).toBe('HIT');
  expect(await res.text()).toContain('Date of birth');
});

for (const sub of ['', '/plan', '/plan/classic', '/check-ins/k-1']) {
  test(`/clients/[clientId]${sub} returns byte-identical HTML for two ids`, async ({ request }) => {
    const [a, b] = await Promise.all(
      ['c-1', 'c-2'].map((id) => request.get(`/clients/${id}${sub}`, { maxRedirects: 0 })),
    );
    expect(a?.status()).toBe(200);
    expect(b?.status()).toBe(200);
    const [htmlA, htmlB] = await Promise.all([a?.text(), b?.text()]);
    // A boolean, not a text diff: the pages are about 150 KB each.
    expect(htmlA === htmlB, 'the HTML differs between client ids').toBe(true);
  });
}
