import { expect, test } from '@playwright/test';
import answers from './fixtures/client-with-plan.json' with { type: 'json' };

const TITLES: Readonly<Record<string, string>> = {
  '/': 'Today',
  '/notifications': 'Inbox',
  '/clients': 'Clients',
  '/clients/new': 'New client',
  '/clients/c-1': 'Client',
  '/clients/c-1/progress': 'Client',
  '/clients/c-1/meal-plan': 'Client',
  '/clients/c-1/check-in': 'Check-in',
  '/clients/c-1/check-ins/k-1': 'Check-in',
  '/clients/c-1/vitals/new': 'Weigh-in and vitals',
  '/clients/c-1/goal/new': 'Goal',
  '/clients/c-1/dietary': 'Dietary profile',
  '/clients/c-1/plan': 'Plan editor',
  '/clients/c-1/plan/classic': 'Classic plan editor',
  '/tools': 'Tools',
  '/tools/meals': 'How meals are planned',
  '/tools/targets': 'How targets work',
  '/settings': 'Account',
  '/settings/meal-planner': 'Meal naming instructions',
  '/login': 'Sign in',
  '/signup': 'Create coach account',
  '/forgot-password': 'Reset your password',
};

test.describe('each page names itself in the browser (#701)', () => {
  test.use({ javaScriptEnabled: false });
  for (const [path, title] of Object.entries(TITLES)) {
    test(`${path} is "${title}" in the server's HTML`, async ({ page }) => {
      await page.goto(path);
      await expect(page).toHaveTitle(`${title} | GymOS Coach`);
      expect(await page.locator('title').count()).toBe(1);
    });
  }
});

test('the title follows a move inside the app and never carries the client', async ({ page }) => {
  const now = Math.floor(Date.now() / 1000);
  const byPath: Readonly<Record<string, object>> = answers;
  const client = answers['/v1/roster'].items[0];
  if (client === undefined) throw new Error('the fixture has no client');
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
  await page.goto('/clients');
  await expect(page).toHaveTitle('Clients | GymOS Coach');
  await page.getByRole('button', { name: client.name }).first().click();
  await expect(page.getByRole('heading', { level: 1, name: client.name })).toBeVisible();
  await expect(page).toHaveTitle('Client | GymOS Coach');
  const sections = page.getByRole('group', { name: 'Sections of this client' });
  for (const [section, path] of [
    ['Progress', 'progress'],
    ['Plan', 'meal-plan'],
  ] as const) {
    await sections.getByRole('button', { name: section, exact: true }).click();
    await page.waitForURL(`**/clients/*/${path}`);
    await expect(page).toHaveTitle('Client | GymOS Coach');
  }
  await page.goBack();
  await expect(page).toHaveTitle('Clients | GymOS Coach');
});

for (const path of ['/no/such/page', '/login/nope'])
  test(`${path} is named by the not-found screen (#701)`, async ({ page, context }) => {
    const now = Math.floor(Date.now() / 1000);
    const hint = { name: 'gymos_hint', value: `${now + 900}.${now + 86_400}` };
    await context.addCookies([{ ...hint, url: 'http://127.0.0.1:3000' }]);
    await page.goto(path);
    await expect(page).toHaveTitle("This screen isn't on the roster | GymOS Coach");
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      "This screen isn't on the roster",
    );
  });
