import { expect, test, type Page } from '@playwright/test';
import answers from './fixtures/client-with-plan.json' with { type: 'json' };

const BRAND = ['Onest', 'Schibsted Grotesk'];
const ID = answers['/v1/roster'].items[0]?.id ?? '';
const nowS = () => Math.floor(Date.now() / 1000);

const asDraft = (json: object) =>
  JSON.stringify(json)
    .replaceAll('"PUBLISHED"', '"DRAFT"')
    .replace(/"publishedAt":"[^"]*"/g, '"publishedAt":null');

const open = async (page: Page, path: string, ready: string, draft = false) => {
  await page.context().addCookies([
    {
      name: 'gymos_hint',
      value: `${nowS() + 900}.${nowS() + 86_400}`,
      url: 'http://127.0.0.1:3000',
    },
  ]);
  const byPath: Readonly<Record<string, object>> = answers;
  await page.route('**/v1/**', (r) => {
    const { pathname } = new URL(r.request().url());
    if (draft && r.request().method() !== 'GET')
      return r.fulfill({ status: 409, json: { code: 'FOOD_RULES_CHANGED', title: 'x' } });
    if (draft && pathname.endsWith('/diff'))
      return r.fulfill({ json: { planId: pathname.split('/')[3], live: null, entries: [] } });
    const json = byPath[pathname];
    return json === undefined
      ? r.fulfill({ status: 404, json: { error: 'not in this test' } })
      : r.fulfill({
          contentType: 'application/json',
          body: draft ? asDraft(json) : JSON.stringify(json),
        });
  });
  await page.goto(`/clients/${ID}${path}`);
  await expect(page.getByText(ready).first()).toBeVisible();
};

const otherFonts = (page: Page) =>
  page.evaluate((brand) => {
    const texts = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const other: string[] = [];
    let seen = 0;
    while (texts.nextNode()) {
      const el = texts.currentNode.parentElement;
      const words = texts.currentNode.textContent?.trim() ?? '';
      if (words === '' || el === null || el.closest('.gd-cp, .gd-pl, .gd-pls') === null) continue;
      if (!el.checkVisibility({ visibilityProperty: true })) continue;
      if (el.closest('.sr, button[aria-label="Italic"]') !== null) continue;
      seen += 1;
      const { fontFamily, fontWeight } = getComputedStyle(el);
      const face = fontFamily.split(',')[0]?.replaceAll('"', '').trim() ?? '';
      if (!brand.includes(face) || Number(fontWeight) < 400)
        other.push(`${words}: ${face} ${fontWeight}`);
    }
    return { seen, other };
  }, BRAND);

const expectBrandFonts = async (page: Page) => {
  const { seen, other } = await otherFonts(page);
  expect(other).toEqual([]);
  expect(seen).toBeGreaterThan(20);
};

for (const [label, viewport] of [
  ['phone', { width: 390, height: 844 }],
  ['desktop', { width: 1440, height: 900 }],
] as const) {
  test.describe(`every text is in the brand's fonts, ${label} (O525)`, () => {
    test.use({ viewport });

    test('the client page, its menu and the note sheet', async ({ page }) => {
      await open(page, '', 'Starting weight');
      await expectBrandFonts(page);
      await page.getByRole('button', { name: 'More actions' }).click();
      await expect(page.getByRole('menu')).toBeVisible();
      await expectBrandFonts(page);
      await page.keyboard.press('Escape');
      await page.getByRole('button', { name: 'Add note' }).click();
      await expect(page.getByRole('dialog')).toBeVisible();
      await expectBrandFonts(page);
    });

    test('Progress, with a check-in open', async ({ page }) => {
      await open(page, '/progress', 'The path to the goal');
      await page.locator('button[aria-expanded="false"][aria-controls^="qb-"]').first().click();
      await expect(page.getByRole('button', { name: 'Open check-in' })).toBeVisible();
      await expectBrandFonts(page);
    });

    test("the client page's Plan tab", async ({ page }) => {
      await open(page, '/meal-plan', 'Objective');
      await expectBrandFonts(page);
    });

    test('Plan, its option sheet and its More menu', async ({ page }) => {
      await open(page, '/plan', 'Kept out of this plan');
      await expectBrandFonts(page);
      await page.locator('.gd-pl button.op').first().click();
      await expect(page.getByRole('dialog')).toBeVisible();
      await expectBrandFonts(page);
      await page.getByRole('button', { name: 'Done' }).click();
      await page.getByRole('button', { name: 'More actions' }).click();
      await expect(page.getByText('Edit in the classic editor')).toBeVisible();
      await expectBrandFonts(page);
    });

    test('a draft: its menu, option sheet, food search, a failed option and the review', async ({
      page,
    }) => {
      await open(page, '/plan', 'Kept out of this plan', true);
      await expectBrandFonts(page);
      await page.getByRole('button', { name: 'More actions' }).click();
      await expect(page.getByRole('menuitem', { name: /Discard/ })).toBeVisible();
      await expectBrandFonts(page);
      await page.keyboard.press('Escape');
      await page.locator('.gd-pl button.op').first().click();
      await page.getByRole('button', { name: 'Add a food' }).click();
      await page.getByRole('searchbox').fill('egg');
      await expect(page.locator('.empty5')).toBeVisible();
      await expectBrandFonts(page);
      await page.keyboard.press('Escape');
      await page.keyboard.press('Escape');
      await page.getByRole('button', { name: 'Add option C' }).first().click();
      await page.locator('.pick5 button').first().click();
      await expect(page.getByText("Couldn't build option C")).toBeVisible();
      await expectBrandFonts(page);
      await page.getByRole('button', { name: 'Review and publish' }).click();
      await expect(page.getByRole('dialog')).toBeVisible();
      await expectBrandFonts(page);
    });
  });
}
