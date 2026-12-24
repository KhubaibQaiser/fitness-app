import { expect, test, type Page } from '@playwright/test';
import answers from './fixtures/client-with-plan.json' with { type: 'json' };

const byPath: Readonly<Record<string, object>> = answers;
const client = answers['/v1/clients/01a2a408-fb28-709e-a4cb-e02dca5c0557'];
const FIRST = '01a2a40f-9a17-7e03-b59e-499dd4d1505a';
const NEXT = '01a2a40f-9a17-7e03-b59e-499dd4d1505b';
const nowS = () => Math.floor(Date.now() / 1000);

const asDraft = (json: object) =>
  JSON.stringify(json)
    .replaceAll('"PUBLISHED"', '"DRAFT"')
    .replace(/"publishedAt":"[^"]*"/g, '"publishedAt":null');
const asNext = (json: object) =>
  asDraft(json).replaceAll(FIRST, NEXT).replaceAll('"version":1', '"version":2');

const serve = async (page: Page) => {
  let published = false;
  const first = (json: object) => (published ? JSON.stringify(json) : asDraft(json));
  await page.context().addCookies([
    {
      name: 'gymos_hint',
      value: `${nowS() + 900}.${nowS() + 86_400}`,
      url: 'http://127.0.0.1:3000',
    },
  ]);
  await page.route('**/v1/**', (r) => {
    const { pathname } = new URL(r.request().url());
    const answer = (body: string) => r.fulfill({ contentType: 'application/json', body });
    if (r.request().method() === 'POST' && pathname.endsWith('/publish')) {
      published = true;
      return answer(JSON.stringify(client.plans[0]));
    }
    if (pathname.endsWith('/diff'))
      return r.fulfill({ json: { planId: pathname.split('/')[3], live: null, entries: [] } });
    if (pathname === `/v1/clients/${client.client.id}`) {
      const now = client.plans.flatMap((p) => (published ? [asNext(p), first(p)] : [first(p)]));
      return r.fulfill({ json: { ...client, plans: now.map((p) => JSON.parse(p)) } });
    }
    const json = byPath[pathname.replace(NEXT, FIRST)];
    if (json === undefined) return r.fulfill({ status: 404, json: { error: 'not in this test' } });
    return answer(pathname.includes(NEXT) ? asNext(json) : first(json));
  });
  await page.goto(`/clients/${client.client.id}/meal-plan`);
  await page.getByRole('link', { name: 'Review draft' }).click();
  await expect(page.getByRole('heading', { name: 'Version 1' })).toBeVisible();
};

const tickAll = async (page: Page) => {
  await page.getByRole('button', { name: 'Review and publish' }).click();
  for (const row of await page.getByRole('dialog').locator('label').all()) await row.click();
};

for (const [label, viewport] of [
  ['phone', { width: 390, height: 844 }],
  ['desktop', { width: 1440, height: 900 }],
] as const) {
  test.describe(`coming back to Plan, ${label}`, () => {
    test.use({ viewport });

    test('after a publish, a newer draft is what "Review draft" opens', async ({ page }) => {
      await serve(page);
      await tickAll(page);
      await page
        .getByRole('dialog')
        .getByRole('button', { name: /^Publish/ })
        .click();
      await expect(page.getByRole('dialog')).toBeHidden();
      await expect(page.getByRole('button', { name: 'Review and publish' })).toBeHidden();
      await expect(page.getByRole('heading', { name: 'Version 1' })).toBeVisible();
      await page.getByRole('button', { name: 'Back to the client' }).click();
      await page.getByRole('link', { name: 'Review draft' }).click();
      await expect(page.getByRole('heading', { name: 'Version 2' })).toBeVisible();
    });

    test('nothing the coach left open is still open, and every meal is on option A', async ({
      page,
    }) => {
      await serve(page);
      const lunch = page.getByRole('region', { name: 'Lunch' });
      await lunch.getByRole('button', { name: /^Option B/ }).click();
      await tickAll(page);
      await page.goBack();
      await page.getByRole('link', { name: 'Review draft' }).click();
      await expect(page.getByRole('heading', { name: 'Version 1' })).toBeVisible();
      await expect(page.getByRole('dialog')).toHaveCount(0);
      await expect(lunch.getByRole('button', { name: /^Option A/ })).toHaveAttribute(
        'aria-pressed',
        'true',
      );
    });
  });
}
