import { expect, test, type Page } from '@playwright/test';
import answers from './fixtures/client-with-plan.json' with { type: 'json' };

const FIRST = '01a2a408-fb28-709e-a4cb-e02dca5c0557';
const FIRST_NAME = 'Adnan (Demo)';
const SECOND = '01a2a408-fb28-709e-a4cb-e02dca5c0558';
const SECOND_NAME = 'Bilal (Demo)';
const PHONE = { width: 390, height: 844 };
const DESKTOP = { width: 1440, height: 900 };

const asSecond = (text: string) =>
  text.replaceAll(FIRST, SECOND).replaceAll(FIRST_NAME, SECOND_NAME);

const notice = (id: string, clientId: string, clientName: string) => ({
  id,
  type: 'OFF_TRACK',
  priority: 'HIGH',
  payload: {},
  deepLink: `/clients/${clientId}`,
  readAt: null,
  createdAt: '2026-12-23T08:00:00Z',
  clientName,
  overdueDays: null,
});
const overdue = (clientId: string, clientName: string, daysOverdue: number) => ({
  clientId,
  clientName,
  lastWeight: null,
  weights: [],
  notes: [],
  livePlan: null,
  reason: {
    kind: 'CHECKIN_OVERDUE',
    checkInId: `k-${clientId}`,
    scheduledFor: '2026-12-10',
    daysOverdue,
  },
  coach: null,
  detail: null,
});
const roster = answers['/v1/roster'];
const rosterItems = [
  ...roster.items,
  ...roster.items.map((item) => ({ ...item, id: SECOND, name: SECOND_NAME })),
];
const byPath: Readonly<Record<string, object>> = {
  ...answers,
  '/v1/roster': {
    ...roster,
    items: rosterItems,
    counts: { ...roster.counts, all: rosterItems.length },
  },
  '/v1/notifications': {
    items: [notice('n-1', FIRST, FIRST_NAME), notice('n-2', SECOND, SECOND_NAME)],
  },
  '/v1/today': {
    scope: 'mine',
    groups: {
      redFlags: [],
      plansBlocked: [],
      overdue: [overdue(FIRST, FIRST_NAME, 9), overdue(SECOND, SECOND_NAME, 5)],
      dueToday: [],
      drafts: [],
      intakeDrafts: [],
    },
    counts: {
      redFlags: 0,
      plansBlocked: 0,
      overdue: 2,
      dueToday: 0,
      drafts: 0,
      intakeDrafts: 0,
    },
    nextDueOn: '2026-12-25',
    week: { done: 2, total: 8, endsOn: '2026-12-27' },
    activity: [],
  },
};

const openWithNoAnswerForTheMove = async (page: Page, path: string) => {
  const now = Math.floor(Date.now() / 1000);
  await page
    .context()
    .addCookies([
      { name: 'gymos_hint', value: `${now + 900}.${now + 86_400}`, url: 'http://127.0.0.1:3000' },
    ]);
  await page.route('**/v1/**', (route) => {
    const { pathname } = new URL(route.request().url());
    const json = byPath[pathname.replace(SECOND, FIRST)];
    if (json === undefined)
      return route.fulfill({ status: 404, json: { error: 'not in this test' } });
    const body = JSON.stringify(json);
    return route.fulfill({
      contentType: 'application/json',
      body: pathname.includes(SECOND) ? asSecond(body) : body,
    });
  });
  await page.route('**/clients/**', (route) => {
    const { pathname } = new URL(route.request().url());
    if (pathname.startsWith('/v1/')) return route.fallback();
    const headers = route.request().headers();
    const isTheMove = headers.rsc !== undefined && headers['next-router-prefetch'] === undefined;
    return isTheMove ? undefined : route.continue();
  });
  await page.goto(path);
  await page.waitForLoadState('networkidle');
};

const expectSecondClient = async (page: Page) => {
  await expect(page).toHaveURL(new RegExp(`/clients/${SECOND}$`));
  await expect(page.getByRole('heading', { level: 1, name: SECOND_NAME })).toBeVisible();
};

test.describe('a client opens without waiting for the server, prefetched or not (B27)', () => {
  for (const [label, viewport] of [
    ['phone', PHONE],
    ['desktop', DESKTOP],
  ] as const) {
    test(`from the Clients list, ${label}`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await openWithNoAnswerForTheMove(page, '/clients');
      await page.getByRole('button', { name: /^Bilal/ }).click();
      await expectSecondClient(page);
    });
  }

  test('from an Inbox notice', async ({ page }) => {
    await page.setViewportSize(PHONE);
    await openWithNoAnswerForTheMove(page, '/notifications');
    await page.getByRole('button', { name: /^Bilal/ }).click();
    await expectSecondClient(page);
  });

  test('from the search', async ({ page }) => {
    await page.setViewportSize(DESKTOP);
    await openWithNoAnswerForTheMove(page, '/settings');
    await page.keyboard.press('/');
    await page.getByPlaceholder('Search clients and actions').fill('Demo');
    const second = page.getByRole('option', { name: SECOND_NAME, exact: true });
    await expect(second).toBeVisible();
    await page.waitForLoadState('networkidle');
    await second.click();
    await expectSecondClient(page);
  });

  test("from Today's button, whose address also carries the queue", async ({ page }) => {
    await page.setViewportSize(PHONE);
    await openWithNoAnswerForTheMove(page, '/');
    await page.getByRole('button', { name: 'Start check-in' }).click();
    await expect(page).toHaveURL(
      new RegExp(`/clients/${FIRST}/check-in\\?from=today&next=${SECOND}$`),
    );
  });
});

test('a filter chosen beside an open client stays when the client closes (B35)', async ({
  page,
}) => {
  await page.setViewportSize(DESKTOP);
  await openWithNoAnswerForTheMove(page, '/clients');
  await page.getByRole('button', { name: /^Bilal/ }).click();
  await expectSecondClient(page);
  const filter = page.getByRole('button', { name: /^Needs you/ });
  await filter.click();
  await expect(page).toHaveURL(new RegExp(`/clients/${SECOND}\\?show=attention$`));
  await page.goBack();
  await expect(page).toHaveURL(/\/clients\?show=attention$/);
  await expect(filter).toHaveAttribute('aria-pressed', 'true');
});

for (const [label, viewport] of [
  ['phone', PHONE],
  ['desktop', DESKTOP],
] as const) {
  test(`focus returns to the client's row after the browser's Back, ${label}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await openWithNoAnswerForTheMove(page, '/clients');
    const row = page.getByRole('button', { name: /^Bilal/ });
    await row.click();
    await expectSecondClient(page);
    await page.goBack();
    await expect(page).toHaveURL(/\/clients$/);
    await expect(page.getByRole('heading', { level: 1, name: SECOND_NAME })).toHaveCount(0);
    await expect(row).toBeFocused();
  });
}

const pressMenu = (page: Page, name: string) =>
  page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name }).click();

for (const opened of [true, false]) {
  test(`Clients in the menu starts fresh, ${opened ? 'with a client open' : 'on the filtered list'}, and Back returns to the filter`, async ({
    page,
  }) => {
    await page.setViewportSize(DESKTOP);
    await openWithNoAnswerForTheMove(page, '/clients');
    const filter = page.getByRole('button', { name: /^Needs you/ });
    await filter.click();
    await expect(page).toHaveURL(/\/clients\?show=attention$/);
    if (opened) {
      await page.getByRole('button', { name: /^Adnan/ }).click();
      await expect(page).toHaveURL(new RegExp(`/clients/${FIRST}\\?show=attention$`));
    }
    await pressMenu(page, 'Clients');
    await expect(page).toHaveURL(/\/clients$/);
    await expect(filter).toHaveAttribute('aria-pressed', 'false');
    await page.goBack();
    await expect(page).toHaveURL(/\?show=attention$/);
    await expect(filter).toHaveAttribute('aria-pressed', 'true');
  });
}

test('a filter chosen beside a client stays on Back when the visit began on Today', async ({
  page,
}) => {
  await page.setViewportSize(DESKTOP);
  await openWithNoAnswerForTheMove(page, '/');
  await pressMenu(page, 'Clients');
  await page
    .getByRole('list', { name: /^Clients/ })
    .getByRole('button', { name: /^Bilal/ })
    .click();
  await expectSecondClient(page);
  const filter = page.getByRole('button', { name: /^Needs you/ });
  await filter.click();
  await expect(page).toHaveURL(new RegExp(`/clients/${SECOND}\\?show=attention$`));
  await page.goBack();
  await expect(page).toHaveURL(/\/clients\?show=attention$/);
  await expect(filter).toHaveAttribute('aria-pressed', 'true');
});

test('the skip link beside a client does not make the menu press keep the filter', async ({
  page,
}) => {
  await page.setViewportSize(DESKTOP);
  await openWithNoAnswerForTheMove(page, '/clients');
  await page.getByRole('button', { name: /^Needs you/ }).click();
  await page.getByRole('button', { name: /^Adnan/ }).click();
  await expect(page).toHaveURL(new RegExp(`/clients/${FIRST}\\?show=attention$`));
  await page.getByRole('link', { name: 'Skip to main content' }).focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/show=attention#/);
  await pressMenu(page, 'Clients');
  await expect(page).toHaveURL(/\/clients$/);
});

test('Inbox in the menu starts fresh on the filtered Inbox', async ({ page }) => {
  await page.setViewportSize(DESKTOP);
  await openWithNoAnswerForTheMove(page, '/notifications?show=all');
  await pressMenu(page, 'Inbox');
  await expect(page).toHaveURL(/\/notifications$/);
});
