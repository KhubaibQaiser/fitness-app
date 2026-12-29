import { expect, test, type Page } from '@playwright/test';
import answers from './fixtures/client-with-plan.json' with { type: 'json' };

const ID = '01a2a408-fb28-709e-a4cb-e02dca5c0557';
const PHONE = { width: 390, height: 640 };
const SMALL_PHONE = { width: 390, height: 480 };
const DESKTOP = { width: 1280, height: 640 };
const HOME_BAR = 34;
const GAP = 12;
const ABOVE_WINDOW = 24;
const ABOVE_WINDOW_WITH_DOCK = 108;

const ANSWERS: Record<string, unknown> = {
  ...answers,
  [`/v1/clients/${ID}/check-ins`]: { items: [] },
  '/v1/check-ins': { items: [], today: '2026-12-23' },
  '/v1/me/meal-instructions': { text: '', updatedAt: null },
  '/v1/intake-drafts': { items: [] },
};

const FORMS = [
  { name: 'New client', path: '/clients/new', size: PHONE, below: ABOVE_WINDOW },
  { name: 'Check-in', path: `/clients/${ID}/check-in`, size: PHONE, below: ABOVE_WINDOW },
  { name: 'Goal', path: `/clients/${ID}/goal/new`, size: PHONE, below: ABOVE_WINDOW },
  { name: 'Weigh-in', path: `/clients/${ID}/vitals/new`, size: SMALL_PHONE, below: ABOVE_WINDOW },
  { name: 'Dietary', path: `/clients/${ID}/dietary`, size: PHONE, below: ABOVE_WINDOW },
  {
    name: 'Meal instructions',
    path: '/settings/meal-planner',
    size: PHONE,
    below: ABOVE_WINDOW_WITH_DOCK,
  },
  { name: 'New client on desktop', path: '/clients/new', size: DESKTOP, below: 16 },
];

const open = async (page: Page, baseURL: string | undefined, path: string) => {
  const now = Math.floor(Date.now() / 1000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page
    .context()
    .addCookies([
      { name: 'gymos_hint', value: `${now + 900}.${now + 86_400}`, url: baseURL ?? '' },
    ]);
  await page.route('**/v1/**', (route) => {
    const json = ANSWERS[new URL(route.request().url()).pathname];
    return json === undefined
      ? route.fulfill({ status: 404, json: { error: 'not in this test' } })
      : route.fulfill({ json });
  });
  await page.goto(path);
  const bar = page.locator('[data-gd-scroll] .bar:visible');
  await expect(bar).toHaveCount(1);
  await expect(page.locator('[data-gd-scroll] [aria-busy=true]')).toHaveCount(0);
  return bar;
};

for (const { name, path, size, below } of FORMS) {
  test(`${name}: the end of the form stays ${GAP} px above its bar`, async ({ page, baseURL }) => {
    await page.setViewportSize(size);
    const bar = await open(page, baseURL, path);
    const atEnd = () =>
      bar.evaluate((node) => {
        const scroller = node.closest('[data-gd-scroll]');
        const form = node.previousElementSibling;
        if (scroller === null || form === null) throw new Error('No scroller or form by the bar');
        scroller.scrollTop = scroller.scrollHeight;
        const box = node.getBoundingClientRect();
        return {
          scrolled: scroller.scrollTop > 0,
          gap: Math.round(box.top - form.getBoundingClientRect().bottom),
          below: Math.round(window.innerHeight - box.bottom),
        };
      });
    await expect.poll(atEnd).toEqual({ scrolled: true, gap: GAP, below });
  });
}

const FIELDS = [
  { name: 'New client', path: '/clients/new', field: 'Email' },
  { name: 'Check-in', path: `/clients/${ID}/check-in`, field: 'Notes for this week' },
  { name: 'Weigh-in', path: `/clients/${ID}/vitals/new`, field: 'Waist' },
];

for (const { name, path, field } of FIELDS) {
  test(`${name}: a field scrolled into view stops ${GAP} px above the bar on a phone with a home bar`, async ({
    page,
    baseURL,
  }) => {
    await page.setViewportSize(SMALL_PHONE);
    const session = await page.context().newCDPSession(page);
    await session.send('Emulation.setSafeAreaInsetsOverride', { insets: { bottom: HOME_BAR } });
    const bar = await open(page, baseURL, path);
    const input = page.getByRole('textbox', { name: field });
    await expect(input).toBeVisible();
    const atRest = async () => {
      await input.evaluate((node) => {
        const scroller = node.closest('[data-gd-scroll]');
        if (scroller === null) throw new Error('No scroller around the field');
        scroller.scrollTop = 0;
        node.scrollIntoView({ block: 'end' });
      });
      const [barBox, fieldBox] = await Promise.all([bar.boundingBox(), input.boundingBox()]);
      if (barBox === null || fieldBox === null) throw new Error('No box for the bar or the field');
      return {
        gap: Math.round(barBox.y - fieldBox.y - fieldBox.height),
        below: Math.round(SMALL_PHONE.height - barBox.y - barBox.height),
      };
    };
    await expect.poll(atRest).toEqual({ gap: GAP, below: ABOVE_WINDOW + HOME_BAR });
  });
}
