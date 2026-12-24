// Requests per minute while a signed-in coach sits idle on a tab: every request the page makes, split into
// route fetches (`_rsc`, the router's), API calls (`/v1/`) and the rest. Shows whether prefetching floods the API.
// With `taps` (default 0) it then taps through the five dock tabs that many times, 2 s apart, and reports the
// requests per tap, so the cost of prefetching on a route change shows too.
// Usage: PILOT_COACH_PASSWORD=... node scripts/perf/idle-requests.mjs <webBase> [path=/] [seconds=60] [taps=0]
//        CHROME_CHANNEL=chrome uses the installed Chrome (default: Playwright's chromium)
import { createRequire } from 'node:module';
import { apiClient, coachCredentials } from './lib.mjs';

const { chromium } = createRequire(new URL('../../apps/web/package.json', import.meta.url))(
  '@playwright/test',
);
const [base, path = '/', seconds = '60', taps = '0'] = process.argv.slice(2);
if (!base) throw new Error('usage: idle-requests.mjs <webBase> [path] [seconds] [taps]');
apiClient(base); // asserts the base URL is on this machine

const browser = await chromium.launch(
  process.env.CHROME_CHANNEL ? { channel: process.env.CHROME_CHANNEL } : {},
);
try {
  const { email, password } = coachCredentials();
  const page = await (
    await browser.newContext({ viewport: { width: 390, height: 844 } })
  ).newPage();
  await page.goto(base + '/login');
  await page.waitForLoadState('networkidle');
  await page.getByRole('textbox', { name: 'Email' }).fill(email);
  await page.getByPlaceholder('Your password').fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.waitForURL((u) => !u.pathname.startsWith('/login'));
  await page.goto(base + path);
  await page.waitForLoadState('networkidle');
  // Let the first load's own requests finish, then count only what an idle page does.
  await page.waitForTimeout(3000);
  const counts = { rsc: 0, prefetchRsc: 0, api: 0, other: 0 };
  page.on('request', (request) => {
    const url = request.url();
    if (url.includes('_rsc=')) {
      counts[request.headers()['next-router-prefetch'] ? 'prefetchRsc' : 'rsc']++;
    } else if (new URL(url).pathname.startsWith('/v1/')) counts.api++;
    else counts.other++;
  });
  await page.waitForTimeout(Number(seconds) * 1000);
  const idle = { ...counts };
  const LABELS = ['Clients', 'Inbox', 'Tools', 'Account', 'Today'];
  for (const key of Object.keys(counts)) counts[key] = 0;
  for (let i = 0; i < Number(taps); i++) {
    await page
      .locator('[aria-label="Main"]')
      .getByText(LABELS[i % 5], { exact: true })
      .click();
    await page.waitForTimeout(2000);
  }
  const perTap = (n) => (Number(taps) > 0 ? +(n / Number(taps)).toFixed(1) : 0);
  const perMinute = (n) => +((n * 60) / Number(seconds)).toFixed(1);
  console.log(
    JSON.stringify({
      path,
      seconds: Number(seconds),
      idlePerMinute: Object.fromEntries(Object.entries(idle).map(([k, v]) => [k, perMinute(v)])),
      perTap: Object.fromEntries(Object.entries(counts).map(([k, v]) => [k, perTap(v)])),
    }),
  );
} finally {
  await browser.close();
}
