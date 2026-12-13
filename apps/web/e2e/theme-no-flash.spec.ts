import { expect, test, type Page, type Route } from '@playwright/test';
import { GLASS_DECK_COLORS } from '../../../packages/ui/src/glass-deck/colors';
import { poolColors } from '../../../packages/ui/src/glass-deck/sky-maths';
import { GLASS_TINTS } from '../../../packages/ui/src/glass-deck/tuning';

/**
 * ADR-0028 W1a (Decision 5): the static shell carries no theme, and the head script's `<html>` class colours
 * what paints first. With every JS chunk held the page is painted but not hydrated: the body, the sky (floor
 * and both pools) and the inherited text colour must already be the stored mode's, and stay the same once
 * React hydrates, with no hydration error. The shell's glass bars draw only after `me` loads, so `/v1/*` is
 * answered in the browser and the bar is checked after hydration.
 *
 * `/login` needs no API and always runs. The signed-in `/` needs one: its layout fetches `me` on the server,
 * which a browser route cannot answer, and with no API the page is a 500. Those cases skip, saying why, unless
 * the in-memory API and delay proxy of route-skeletons.spec.ts are up (CI's smoke job has none). See
 * scripts/perf/README.md.
 */

const apiUp =
  process.env.E2E_API_DELAY_URL !== undefined && process.env.PILOT_COACH_PASSWORD !== undefined;
const NEEDS_API =
  'needs E2E_API_DELAY_URL (the delay proxy) and PILOT_COACH_PASSWORD (the in-memory API)';

type Mode = 'light' | 'dark';

const CASES: { name: string; os: Mode; stored: Mode | null; mode: Mode }[] = [
  { name: 'System on a dark OS', os: 'dark', stored: null, mode: 'dark' },
  { name: 'System on a light OS', os: 'light', stored: null, mode: 'light' },
  { name: 'forced Light on a dark OS', os: 'dark', stored: 'light', mode: 'light' },
  { name: 'forced Dark on a light OS', os: 'light', stored: 'dark', mode: 'dark' },
];

const ROUTES = [
  { path: '/login', signedIn: false },
  { path: '/', signedIn: true },
] as const;

const BODY_BG: Record<Mode, string> = { light: 'rgb(245, 248, 255)', dark: 'rgb(11, 18, 32)' };

/** The static shell renders the sky at 13:00 (`use-sky-hour.ts`); the clock is held there so the hour does not move it. */
const SKY_HOUR = 13;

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

const liveHint = () => {
  const now = Math.floor(Date.now() / 1000);
  return `${now + 900}.${now + 86_400}`;
};

const HYDRATION_ERROR = /hydrat|#418|#419|#423|#425/i;

const isHydrated = (page: Page) =>
  page.evaluate(() => Object.keys(document).some((k) => k.startsWith('__reactContainer')));

/** What paints first: the `<html>` theme, the body, the sky's floor and pools, and the text colour the app inherits. */
const paint = (page: Page) =>
  page.evaluate(() => {
    const sky = document.querySelector('.gd-sky');
    if (sky === null) throw new Error('no sky on the page');
    const root = document.documentElement;
    const pools = [...document.querySelectorAll('.gd-pool')].map((pool) => {
      const style = getComputedStyle(pool);
      return {
        color: style.getPropertyValue('--gd-pool-c').trim(),
        image: style.backgroundImage,
      };
    });
    return {
      htmlClass: ['t_light', 't_dark'].filter((c) => root.classList.contains(c)),
      dataTheme: root.dataset.theme,
      colorScheme: root.style.colorScheme,
      bodyBg: getComputedStyle(document.body).backgroundColor,
      skyBase: getComputedStyle(sky).getPropertyValue('--gd-base').trim(),
      skyBg: getComputedStyle(sky).backgroundColor,
      text: getComputedStyle(sky).color,
      pools,
    };
  });

/**
 * ADR-0028 W1b: the `--gd-ink` each element painted with inline `var(--gd-…)` colours resolves to. A Glass Deck
 * component that read the mode in JavaScript drew literals instead, and a boundary hydrating after the theme
 * flipped kept the wrong ones (the W4-shell dark regression).
 */
const gdInline = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll('[style*="var(--gd-"]')].map((el) =>
      getComputedStyle(el).getPropertyValue('--gd-ink').trim(),
    ),
  );

for (const route of ROUTES) {
  for (const c of CASES) {
    test(`${route.path}: ${c.name} paints ${c.mode} before hydration and keeps it`, async ({
      browser,
      baseURL,
    }) => {
      test.skip(route.signedIn && !apiUp, NEEDS_API);
      const ctx = await browser.newContext({
        colorScheme: c.os,
        viewport: { width: 1440, height: 900 },
      });
      try {
        const cookies = [
          ...(c.stored === null
            ? []
            : [{ name: 'gymos.themePreference', value: c.stored, url: baseURL as string }]),
          ...(route.signedIn
            ? [
                { name: 'gymos_refresh', value: 'e2e', url: baseURL as string },
                // A live hint, or the head script sends `/` to /login (ADR-0028 W2).
                { name: 'gymos_hint', value: liveHint(), url: baseURL as string },
              ]
            : []),
        ];
        if (cookies.length > 0) await ctx.addCookies(cookies);
        const page = await ctx.newPage();
        await page.clock.setFixedTime(new Date(2026, 0, 5, SKY_HOUR, 0, 0));
        const errors: string[] = [];
        page.on('console', (m) => {
          if ((m.type() === 'error' || m.type() === 'warning') && HYDRATION_ERROR.test(m.text()))
            errors.push(m.text());
        });
        page.on('pageerror', (e) => errors.push(e.message));
        await page.route('**/v1/**', (r) =>
          new URL(r.request().url()).pathname === '/v1/me'
            ? r.fulfill({ json: ME })
            : r.fulfill({ status: 404, json: { error: 'not in this test' } }),
        );

        // Hold every JS chunk: the page paints from HTML and CSS alone, as it does before hydration.
        const held: Route[] = [];
        let holding = true;
        await page.route(/\/_next\/static\/chunks\/.+\.js(\?.*)?$/, (r) =>
          holding ? void held.push(r) : r.continue(),
        );
        await page.goto(route.path, { waitUntil: 'domcontentloaded' });
        await page.waitForFunction(() =>
          [...document.querySelectorAll('link[rel=stylesheet]')].every(
            (l) => (l as HTMLLinkElement).sheet !== null,
          ),
        );
        expect(held.length, 'no JS chunk was held').toBeGreaterThan(0);
        expect(await isHydrated(page)).toBe(false);
        const before = await paint(page);

        const expected = poolColors(SKY_HOUR, c.mode);
        expect(before).toMatchObject({
          htmlClass: [`t_${c.mode}`],
          dataTheme: c.mode,
          colorScheme: c.mode,
          bodyBg: BODY_BG[c.mode],
          skyBase: GLASS_DECK_COLORS[c.mode].base,
        });
        expect(before.pools.map((p) => p.color.replace(/\s/g, ''))).toEqual([
          expected.sun,
          expected.cool,
        ]);

        holding = false;
        await Promise.all(held.map((r) => r.continue()));
        await page.waitForFunction(() =>
          Object.keys(document).some((k) => k.startsWith('__reactContainer')),
        );
        if (route.signedIn) {
          // The shell's glass bar (the sidebar at 1440) draws once `me` has loaded.
          const bar = page.locator(
            'nav[aria-label="Main"] .gd-glass, .gd-glass[aria-label="Main"]',
          );
          await expect(bar.first()).toBeVisible();
          const g1 = await bar
            .first()
            .evaluate((el) => getComputedStyle(el).getPropertyValue('--gd-g1').trim());
          expect(g1).toBe(GLASS_TINTS[c.mode].g1);
        } else {
          await page.waitForLoadState('load');
        }

        expect(await paint(page)).toEqual(before);
        expect(errors).toEqual([]);
      } finally {
        await ctx.close();
      }
    });
  }

  if (route.signedIn) {
    for (const mode of ['dark', 'light'] as const) {
      test(`${route.path}: Glass Deck components paint ${mode} from variables, before and after hydration`, async ({
        browser,
        baseURL,
      }) => {
        test.skip(!apiUp, NEEDS_API);
        const ctx = await browser.newContext({
          colorScheme: mode === 'dark' ? 'light' : 'dark',
          viewport: { width: 1440, height: 900 },
        });
        try {
          await ctx.addCookies([
            { name: 'gymos.themePreference', value: mode, url: baseURL as string },
            { name: 'gymos_refresh', value: 'e2e', url: baseURL as string },
            { name: 'gymos_hint', value: liveHint(), url: baseURL as string },
          ]);
          const page = await ctx.newPage();
          await page.route('**/v1/**', (r) =>
            new URL(r.request().url()).pathname === '/v1/me'
              ? r.fulfill({ json: ME })
              : r.fulfill({ status: 404, json: { error: 'not in this test' } }),
          );
          const held: Route[] = [];
          let holding = true;
          await page.route(/\/_next\/static\/chunks\/.+\.js(\?.*)?$/, (r) =>
            holding ? void held.push(r) : r.continue(),
          );
          await page.goto(route.path, { waitUntil: 'domcontentloaded' });
          const before = await gdInline(page);
          // Whatever Glass Deck markup the static HTML holds (a component that reads no mode), the variables it
          // paints with already resolve to the stored mode.
          for (const v of before) expect(v).toBe(GLASS_DECK_COLORS[mode].ink);
          holding = false;
          await Promise.all(held.map((r) => r.continue()));
          await page.waitForFunction(() =>
            Object.keys(document).some((k) => k.startsWith('__reactContainer')),
          );
          await expect
            .poll(async () => (await gdInline(page)).length, { message: 'no Glass Deck component' })
            .toBeGreaterThan(0);
          for (const v of await gdInline(page)) expect(v).toBe(GLASS_DECK_COLORS[mode].ink);
        } finally {
          await ctx.close();
        }
      });
    }
  }

  test(`${route.path}: the static HTML carries no theme below <html>`, async ({ request }) => {
    test.skip(route.signedIn && !apiUp, NEEDS_API);
    const res = await request.get(route.path, {
      headers: route.signedIn ? { cookie: 'gymos_refresh=e2e' } : {},
      maxRedirects: 0,
    });
    expect(res.status()).toBe(200);
    const html = await res.text();
    const body = html.slice(html.indexOf('<body'));
    expect(html).toMatch(/<html[^>]*>/);
    expect(html.match(/<html[^>]*>/)?.[0]).not.toMatch(/t_light|t_dark|data-theme|color-scheme/);
    expect(body).not.toContain('t_sub_theme');
    expect(body).not.toMatch(/class="[^"]*\bt_(light|dark)\b/);
    expect(body).not.toMatch(/class="gd-sky"[^>]*data-gd-mode/);
    expect(body).not.toContain('--gd-pool-c:');
  });
}
