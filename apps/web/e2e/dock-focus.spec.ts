import { expect, test, type Page } from '@playwright/test';
import answers from './fixtures/client-with-plan.json' with { type: 'json' };

const [client] = answers['/v1/roster'].items;
const byPath: Readonly<Record<string, object>> = {
  ...answers,
  '/v1/roster': {
    ...answers['/v1/roster'],
    counts: { ...answers['/v1/roster'].counts, all: 24, attention: 24 },
    items: Array.from({ length: 24 }, (_, i) => ({
      ...client,
      id: `demo-${i}`,
      name: `Demo client ${i + 1}`,
    })),
  },
  '/v1/notifications': {
    items: Array.from({ length: 18 }, (_, i) => ({
      id: `n-${i}`,
      type: 'CHECKIN_DUE',
      priority: 'NORMAL',
      payload: {},
      deepLink: '/clients',
      readAt: null,
      createdAt: new Date(Date.now() - i * 3_600_000).toISOString(),
      clientName: `Demo client ${i + 1}`,
      overdueDays: null,
    })),
  },
  '/v1/me/meal-instructions': { instructions: null },
};

const open = async (page: Page, path: string, height: number) => {
  const now = Math.floor(Date.now() / 1000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 390, height });
  await page
    .context()
    .addCookies([
      { name: 'gymos_hint', value: `${now + 900}.${now + 86_400}`, url: 'http://127.0.0.1:3000' },
    ]);
  await page.route('**/v1/**', (route) => {
    const json = byPath[new URL(route.request().url()).pathname];
    return json === undefined
      ? route.fulfill({ status: 404, json: { error: 'not in this test' } })
      : route.fulfill({ json });
  });
  await page.goto(path);
};

const focused = (page: Page) =>
  page.evaluate(async () => {
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const el = document.activeElement;
    const dock = document.querySelector('[aria-label="Main"]');
    if (el === null || dock === null) throw new Error('nothing focused, or no dock');
    const [stop, bar] = [el.getBoundingClientRect(), dock.getBoundingClientRect()];
    return {
      name: el.getAttribute('aria-label') ?? el.textContent,
      inDock: dock.contains(el),
      room: el === document.body ? 0 : Math.round(bar.top - stop.bottom),
    };
  });

for (const [path, ready, stops] of [
  ['/settings', 'coach@pilot.local', 15],
  ['/clients', 'Demo client 8.', 20],
  ['/tools', 'Calorie target', 15],
  ['/notifications', 'Demo client 1', 15],
  ['/settings/meal-planner', 'Save', 4],
] as const)
  for (const height of [844, 664])
    test(`Tab never stops behind the dock on ${path} at 390 x ${height}`, async ({ page }) => {
      await open(page, path, height);
      await expect(page.getByLabel(ready).or(page.getByText(ready)).first()).toBeAttached();
      let seen = 0;
      for (; seen < 80; seen += 1) {
        await page.keyboard.press('Tab');
        const stop = await focused(page);
        if (stop.inDock) break;
        await expect
          .poll(async () => (await focused(page)).room, { message: stop.name ?? path })
          .toBeGreaterThanOrEqual(0);
      }
      expect(seen).toBeGreaterThanOrEqual(stops);
    });
