import { expect, test, type Page } from '@playwright/test';
import { blockBoxes, expectBlocksStill, watchLayoutShift } from './route-skeleton';

/**
 * Each dock route's waiting shape against its loaded screen (revamp, instant tab switches): the skeleton's marked
 * blocks are where the loaded screen's are, to 1 px, and the swap shifts nothing. Light theme, phone and desktop.
 *
 * Needs the in-memory API behind `scripts/perf/delay-proxy.mjs` (so the test can hold the server's answer) and a
 * production web build whose API_ORIGIN is the proxy. It skips, saying why, without them: CI's smoke job has
 * no API. See scripts/perf/README.md.
 *   E2E_API_DELAY_URL=http://127.0.0.1:8282/__delay  PILOT_COACH_PASSWORD=...  E2E_BASE_URL=http://127.0.0.1:3281
 */
const delayUrl = process.env.E2E_API_DELAY_URL;
const password = process.env.PILOT_COACH_PASSWORD;
test.skip(
  delayUrl === undefined || password === undefined,
  'needs E2E_API_DELAY_URL (the delay proxy) and PILOT_COACH_PASSWORD (the in-memory API)',
);

const HOLD_MS = 2000;

const hold = async (ms: number) => {
  const res = await fetch(`${delayUrl}?ms=${ms}`, { method: 'POST' });
  expect(res.status, 'the delay proxy did not take the delay').toBe(204);
};

const signIn = async (page: Page) => {
  await page.goto('/login');
  await page.getByLabel('Email').fill('coach@pilot.local');
  await page.getByPlaceholder('Your password').fill(password as string);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.waitForURL((u) => !u.pathname.startsWith('/login'));
};

const tap = (page: Page, label: string) =>
  page.locator('[aria-label="Main"]').getByText(label, { exact: true }).click();

/**
 * `waiting`: the selector that is on screen only while the route waits; `loaded`: only once it has loaded.
 * `from`: the tab the tap starts on.
 */
const ROUTES = [
  {
    name: 'Today',
    from: 'Inbox',
    fromPath: '/notifications',
    waiting: '[data-testid="route-skeleton"] [data-testid="today-block-deck"]',
    loaded: '[data-testid="today-block-deck"]:not([data-testid="route-skeleton"] *)',
  },
  {
    name: 'Clients',
    from: 'Today',
    fromPath: '/',
    waiting: '[data-testid="clients-block-plate"][aria-busy="true"]',
    loaded: '[data-testid="clients-block-plate"][aria-busy="false"]',
  },
] as const;

for (const size of [
  { label: 'phone 390x844', width: 390, height: 844 },
  { label: 'desktop 1440x1000', width: 1440, height: 1000 },
]) {
  for (const route of ROUTES) {
    test(`${route.name} skeleton holds still on ${size.label}`, async ({ browser }) => {
      const ctx = await browser.newContext({
        viewport: { width: size.width, height: size.height },
        colorScheme: 'light',
      });
      const page = await ctx.newPage();
      try {
        await hold(0);
        await signIn(page);
        // A returning coach: the screen has loaded once, so what it remembers for next time (the roster's counts,
        // Today's row of waiting tokens) is in place. A very first visit moves the roster's labels once (clients design.md 7.1).
        await tap(page, route.name);
        await page.waitForSelector(route.loaded, { state: 'visible', timeout: 8000 });
        await page.waitForTimeout(1500);
        // A fresh load of the tab the tap starts on: the query cache is empty, as on a coach's next visit.
        await page.goto(route.fromPath);
        await page.waitForSelector('[aria-label="Main"]', { state: 'visible' });
        await page.waitForTimeout(1500);
        const shift = await watchLayoutShift(page);

        await hold(HOLD_MS);
        await tap(page, route.name);
        await page.waitForSelector(route.waiting, { state: 'visible', timeout: 5000 });
        // Past the skeleton's own first frames (the deck's mount, the roster's counts).
        await page.waitForTimeout(300);
        const skeleton = await blockBoxes(page);

        await hold(0);
        await page.waitForSelector(route.loaded, { state: 'visible', timeout: HOLD_MS + 8000 });
        // Past the entrance (the deal, the roll): boxes are measured at rest.
        await page.waitForTimeout(2500);
        const loaded = await blockBoxes(page);

        expectBlocksStill(skeleton, loaded);
        const shifted = await shift();
        expect(shifted.value, `layout shift across the swap: ${shifted.moved.join('; ')}`).toBe(0);
      } finally {
        await hold(0);
        await ctx.close();
      }
    });
  }
}
