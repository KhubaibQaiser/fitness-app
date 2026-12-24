import { expect, test, type Browser, type Page } from '@playwright/test';
import { blockBoxes, expectBlocksStill, watchLayoutShift } from './route-skeleton';

/**
 * The five dock routes' loading, first and later (revamp, instant tab switches, shared design.md 9.57). First visit:
 * the waiting screen's marked blocks are where the loaded screen's are, to 1 px, and the swap shifts nothing. Return
 * visit: the screen draws from the query cache with no skeleton frame, and the refresh behind it shifts nothing.
 * Light theme, phone and desktop.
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
  await page.getByRole('textbox', { name: 'Email' }).fill('coach@pilot.local');
  await page.getByPlaceholder('Your password').fill(password as string);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.waitForURL((u) => !u.pathname.startsWith('/login'));
};

const tap = (page: Page, label: string) =>
  page.locator('[aria-label="Main"]').getByText(label, { exact: true }).click();

/**
 * `from`: the tab the tap starts on. `frame`: the box the screen draws as soon as it is up. `waiting`: what is on
 * screen only while its data loads (null: this screen has nothing to wait for, its data arrives with the shell's).
 * `staleWait`: ms to sit away so the cached answer is past the provider's 15 s `staleTime` and a return refetches.
 */
const ROUTES = [
  {
    name: 'Today',
    from: 'Inbox',
    fromPath: '/notifications',
    frame: '[data-testid="today-block-deck"]',
    waiting: '[data-testid="today-skeleton-card-0"]',
    refetch: '/v1/today',
    staleWait: 18_000,
    shiftOnFirstVisit: false,
  },
  {
    name: 'Clients',
    from: 'Today',
    fromPath: '/',
    frame: '[data-testid="clients-block-plate"]',
    waiting: '[data-testid="clients-block-plate"][aria-busy="true"]',
    refetch: null,
    staleWait: 0,
    shiftOnFirstVisit: false,
  },
  {
    name: 'Inbox',
    from: 'Today',
    fromPath: '/',
    frame: '[data-testid="inbox-block-head"]',
    waiting: '[data-testid="inbox-plate"][aria-busy="true"]',
    refetch: null,
    staleWait: 0,
    // The answer decides the list: an empty inbox drops the filter plate (44 px) and its waiting rows for one note
    // (Inbox design.md), so the tray under the head moves on a first visit. Its head is held to 1 px; the shift is not.
    shiftOnFirstVisit: true,
  },
  {
    name: 'Tools',
    from: 'Today',
    fromPath: '/',
    frame: '[data-testid="tools-block-deck"]',
    waiting: '[data-testid="tools-block-deck"][aria-busy="true"]',
    refetch: null,
    staleWait: 0,
    shiftOnFirstVisit: false,
  },
  {
    name: 'Account',
    from: 'Today',
    fromPath: '/',
    frame: '[data-testid="account-block-pane"]',
    waiting: null,
    refetch: null,
    staleWait: 0,
    shiftOnFirstVisit: false,
  },
] as const;

const SIZES = [
  { label: 'phone 390x844', width: 390, height: 844 },
  { label: 'desktop 1440x1000', width: 1440, height: 1000 },
];

const open = async (browser: Browser, size: (typeof SIZES)[number]) => {
  const ctx = await browser.newContext({
    viewport: { width: size.width, height: size.height },
    colorScheme: 'light',
  });
  return { ctx, page: await ctx.newPage() };
};

const settled = async (page: Page, route: (typeof ROUTES)[number], timeout: number) => {
  await page.waitForSelector(route.frame, { state: 'visible', timeout });
  if (route.waiting !== null)
    await page.waitForSelector(route.waiting, { state: 'detached', timeout });
};

for (const size of SIZES) {
  for (const route of ROUTES) {
    test(`${route.name} first visit holds still on ${size.label}`, async ({ browser }) => {
      const { ctx, page } = await open(browser, size);
      try {
        await hold(0);
        await signIn(page);
        // A returning coach: the screen has loaded once, so what it remembers for next time (the roster's counts,
        // Today's row of waiting tokens) is in place. A very first visit moves the roster's labels once (clients design.md 7.1).
        await tap(page, route.name);
        await settled(page, route, 8000);
        await page.waitForTimeout(1500);
        // A fresh load of the tab the tap starts on: the query cache is empty, as on a coach's next visit.
        await page.goto(route.fromPath);
        await page.waitForSelector('[aria-label="Main"]', { state: 'visible' });
        await page.waitForTimeout(1500);
        const shift = await watchLayoutShift(page);

        await hold(HOLD_MS);
        await tap(page, route.name);
        await page.waitForSelector(route.waiting ?? route.frame, {
          state: 'visible',
          timeout: 5000,
        });
        // Past the waiting screen's own first frames (the deck's mount, the roster's counts).
        await page.waitForTimeout(300);
        const waiting = await blockBoxes(page);

        await hold(0);
        await settled(page, route, HOLD_MS + 8000);
        // Past the entrance (the deal, the roll): boxes are measured at rest.
        await page.waitForTimeout(2500);
        const loaded = await blockBoxes(page);

        expectBlocksStill(waiting, loaded);
        const shifted = await shift();
        if (!route.shiftOnFirstVisit)
          expect(shifted.value, `layout shift across the swap: ${shifted.moved.join('; ')}`).toBe(
            0,
          );
      } finally {
        await hold(0);
        await ctx.close();
      }
    });

    test(`${route.name} draws from the cache on a return visit on ${size.label}`, async ({
      browser,
    }) => {
      test.setTimeout(90_000);
      const { ctx, page } = await open(browser, size);
      try {
        await hold(0);
        await signIn(page);
        // Loaded once (Today is where sign-in lands): the cache holds the answer.
        if (route.name !== 'Today') {
          await tap(page, route.name);
          await settled(page, route, 8000);
        } else {
          await settled(page, route, 8000);
        }
        await tap(page, route.from);
        await page.waitForURL((u) => u.pathname === route.fromPath);
        await page.waitForTimeout(route.staleWait || 1500);
        const shift = await watchLayoutShift(page);
        // Every frame after the tap: was a waiting frame ever drawn?
        await page.evaluate((selector) => {
          const w = window as unknown as { __waiting: boolean };
          w.__waiting = false;
          const until = performance.now() + 3500;
          const tick = () => {
            if (selector !== null && document.querySelector(selector) !== null) w.__waiting = true;
            if (performance.now() < until) requestAnimationFrame(tick);
          };
          requestAnimationFrame(tick);
        }, route.waiting);

        await hold(2000);
        const refresh =
          route.refetch === null
            ? null
            : page.waitForResponse((r) => new URL(r.url()).pathname === route.refetch);
        await tap(page, route.name);
        // The API is held for 2 s: what is on screen within 800 ms can only be the cache's.
        await page.waitForSelector(route.frame, { state: 'visible', timeout: 800 });
        const drawn = await blockBoxes(page);
        await refresh;
        await page.waitForTimeout(2500);
        const after = await blockBoxes(page);

        const waited = await page.evaluate(
          () => (window as unknown as { __waiting: boolean }).__waiting,
        );
        expect(waited, 'a waiting frame was drawn on a return visit').toBe(false);
        expectBlocksStill(drawn, after);
        const shifted = await shift();
        expect(shifted.value, `layout shift on the refresh: ${shifted.moved.join('; ')}`).toBe(0);
      } finally {
        await hold(0);
        await ctx.close();
      }
    });
  }
}
