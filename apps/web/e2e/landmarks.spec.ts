import { expect, test, type Page } from '@playwright/test';
import answers from './fixtures/client-with-plan.json' with { type: 'json' };

const CLIENT = '01a2a408-fb28-709e-a4cb-e02dca5c0557';
const CLASSIC = `/clients/${CLIENT}/plan/classic`;
const PLAN_PATH = '/v1/meal-plans/01a2a40f-9a17-7e03-b59e-499dd4d1505a';
const byPath: Readonly<Record<string, object>> = answers;

const signIn = async (page: Page) => {
  const now = Math.floor(Date.now() / 1000);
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
};

for (const path of ['/login', '/signup', '/forgot-password'])
  test(`${path} has one main region and one level 1 heading (#678)`, async ({ page }) => {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
    await expect(page.getByRole('main')).toHaveCount(1);
  });

for (const path of [
  '/clients/new',
  `/clients/${CLIENT}/check-in`,
  '/settings/meal-planner',
  '/notifications',
  '/tools',
])
  test(`${path} has one main region, and Tab reaches the skip link first (#678)`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await signIn(page);
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
    await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible();
    await expect(page.getByRole('main')).toHaveCount(1);
    const skip = page.getByRole('link', { name: 'Skip to main content' });
    await page.keyboard.press('Tab');
    await expect(skip).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('main')).toBeFocused();
  });

const classicHeading = (page: Page, name: string) =>
  expect(page.getByRole('main').getByRole('heading', { level: 1, name, exact: true })).toHaveCount(
    1,
  );

test('the classic plan editor has a level 1 heading, also while its name is edited', async ({
  page,
}) => {
  await signIn(page);
  await page.route('**/v1/meal-plans/*', (route) => {
    const answer = answers[PLAN_PATH];
    return route.fulfill({
      json: { ...answer, plan: { ...answer.plan, status: 'DRAFT' } },
    });
  });
  await page.goto(CLASSIC);
  await classicHeading(page, 'Plan v1');
  await page.getByRole('button', { name: 'Rename plan' }).click();
  await expect(page.getByRole('button', { name: 'Save plan name' })).toBeVisible();
  await classicHeading(page, 'Plan v1');
});

test('the classic plan editor has a level 1 heading while it loads', async ({ page }) => {
  await signIn(page);
  await page.route(`**/v1/clients/${CLIENT}`, () => undefined);
  await page.goto(CLASSIC);
  await expect(page.getByRole('status', { name: 'Loading meal plan' })).toBeVisible();
  await classicHeading(page, 'Meal plan');
});

test('the classic plan editor has a level 1 heading after a failed load', async ({ page }) => {
  await signIn(page);
  await page.route(`**/v1/clients/${CLIENT}`, (route) =>
    route.fulfill({
      status: 500,
      contentType: 'application/problem+json',
      json: { status: 500, code: 'INTERNAL', title: 'Server error' },
    }),
  );
  await page.addInitScript(() => {
    new MutationObserver(() => {
      if (document.querySelector('main')?.textContent.includes('Could not load.') !== true) return;
      const headings = document.querySelectorAll('main [role=heading][aria-level="1"]');
      console.info(`failed load, headings: ${[...headings].map((h) => h.textContent).join()}`);
    }).observe(document, { childList: true, subtree: true });
  });
  const failed = page.waitForEvent('console', (m) => m.text().startsWith('failed load'));
  await page.goto(CLASSIC);
  expect((await failed).text()).toBe('failed load, headings: Meal plan');
  await classicHeading(page, 'Meal plan');
});
