// Tab switches on the production web build: for each dock/sidebar tab, 10 taps from another tab, timed from the
// tap to (a) the first paint of the new route (its skeleton or its content) and (b) its loaded content.
// Dev tool on this machine, not a real-visit measurement. Run against the in-memory API (`dev:pglite`) so
// the numbers carry server render time only, no network or database latency.
// Usage: PILOT_COACH_PASSWORD=... node scripts/perf/tab-switch.mjs <webBase> <outDir>
//        CHROME_CHANNEL=chrome uses the installed Chrome (default: Playwright's chromium)
//        LATENCY_MS=150 adds that round-trip delay to every browser request (CDP), as vitals-flow.mjs does; the local
//        API and server render are otherwise near zero, so without it a switch costs about 60 ms and a skeleton can't show
//        FIRST_VISIT=1 loads the starting tab fresh before each tap, so the target is a first visit (empty query
//        cache); without it a tap is a return visit (cache warm)
//        ONLY=Today,Clients limits the tabs, RUNS=10 the taps per tab (after one warm-up)
//        WIDTHS=390,1440 sets the viewports (default both: dock at 390, sidebar at 1440)
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { apiClient, coachCredentials, median, writeResults } from './lib.mjs';

const { chromium } = createRequire(new URL('../../apps/web/package.json', import.meta.url))(
  '@playwright/test',
);
const [base, out] = process.argv.slice(2);
if (!base || !out) throw new Error('usage: tab-switch.mjs <webBase> <outDir>');
apiClient(base); // asserts the base URL is on this machine
mkdirSync(out, { recursive: true });

const TABS = [
  ['Today', '/'],
  ['Clients', '/clients'],
  ['Inbox', '/notifications'],
  ['Tools', '/tools'],
  ['Account', '/settings'],
];
const LATENCY_MS = Number(process.env.LATENCY_MS ?? 0);
const ONLY = process.env.ONLY?.split(',');
const RUNS = Number(process.env.RUNS ?? 10);
const WIDTHS = (process.env.WIDTHS ?? '390,1440').split(',').map(Number);

// Runs in the page: samples every frame after the tap. A route has painted when the URL is the target's and
// the visible main landmark shows its skeleton ([data-testid="today-skeleton-card-0"]) or its title; it is loaded when the title shows, no skeleton is left and (Today) the cards are in.
const WATCH = ({ path, title }) =>
  new Promise((resolve, reject) => {
    const t0 = performance.now();
    let first = null;
    const tick = () => {
      // The visible one: Next keeps a route that was left in the document, hidden (Cache Components, ADR-0028 W4).
      const main =
        [...document.querySelectorAll('[role="main"]')].find((el) => el.checkVisibility()) ?? null;
      const here = location.pathname === path && main !== null;
      const skeleton = here && main.querySelector('[data-testid="today-skeleton-card-0"]') !== null;
      // Today's title and frame draw before its answer does; its actions leave their dimmed .4 when the cards are in.
      const actions = main?.querySelector('[data-testid="today-block-actions"]');
      const dim =
        title === 'Today' && (actions === null || Number(getComputedStyle(actions).opacity) < 0.9);
      const shown = here && main.innerText.trimStart().startsWith(title);
      const titled = shown && !dim;
      if (first === null && (skeleton || shown)) first = performance.now() - t0;
      if (titled && !skeleton) return resolve({ first, ready: performance.now() - t0 });
      if (performance.now() - t0 > 10_000) return reject(new Error(`${path} not loaded in 10 s`));
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });

const browser = await chromium.launch(
  process.env.CHROME_CHANNEL ? { channel: process.env.CHROME_CHANNEL } : {},
);
const scenarios = {};
try {
  const { email, password } = coachCredentials();
  for (const width of WIDTHS) {
    const ctx = await browser.newContext({ viewport: { width, height: width < 700 ? 844 : 1000 } });
    const page = await ctx.newPage();
    await page.goto(base + '/login');
    await page.waitForLoadState('networkidle');
    await page.getByRole('textbox', { name: 'Email' }).fill(email);
    await page.getByPlaceholder('Your password').fill(password);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await page.waitForURL((u) => !u.pathname.startsWith('/login'));
    await page.waitForTimeout(2500);
    if (LATENCY_MS > 0) {
      const cdp = await ctx.newCDPSession(page);
      await cdp.send('Network.enable');
      await cdp.send('Network.emulateNetworkConditions', {
        offline: false,
        latency: LATENCY_MS,
        downloadThroughput: -1,
        uploadThroughput: -1,
      });
    }
    for (const [label, path] of TABS) {
      if (ONLY && !ONLY.includes(label)) continue;
      const firsts = [];
      const readys = [];
      for (let i = 0; i < RUNS + 1; i++) {
        // Start from a different tab each time, and let the last screen settle.
        const [fromLabel, fromPath] =
          TABS[(TABS.findIndex(([l]) => l === label) + 1 + (i % 4)) % 5];
        if (process.env.FIRST_VISIT) {
          // A fresh load of the tab the tap starts on: the query cache is empty, so the target is a first visit.
          await page.goto(base + fromPath);
          await page.getByRole('main').first().waitFor({ state: 'visible' });
        } else {
          await page.locator('[aria-label="Main"]').getByText(fromLabel, { exact: true }).click();
          await page.waitForURL((u) => u.pathname === fromPath);
        }
        await page.waitForTimeout(1200);
        const watch = page.evaluate(WATCH, { path, title: label });
        await page.locator('[aria-label="Main"]').getByText(label, { exact: true }).click();
        const r = await watch;
        if (i > 0) {
          // run 0 is a warm-up (route chunks and prefetch cache), not counted
          firsts.push(r.first);
          readys.push(r.ready);
        }
      }
      scenarios[`${label} @${width}`] = {
        firstPaintMs: median(firsts),
        loadedMs: median(readys),
      };
      console.log(
        label,
        width,
        'first',
        median(firsts).toFixed(0),
        'loaded',
        median(readys).toFixed(0),
        'ms',
      );
    }
    await ctx.close();
  }
  writeResults(out, 'tab-switch', scenarios);
} finally {
  await browser.close();
}
