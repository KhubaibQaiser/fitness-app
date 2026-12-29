import { expect, test } from '@playwright/test';

const nowS = () => Math.floor(Date.now() / 1000);
const ME = {
  userId: 'coach-a',
  name: 'Coach',
  email: null,
  orgName: 'Org',
  locale: 'en-PK',
  unitPref: 'metric',
  unitPrefs: { weight: 'kg', height: 'cm', length: 'cm' },
  defaultCountry: 'PK',
  currencyPref: 'PKR',
  roles: ['coach'],
};

test('a second unit save is announced again', async ({ page, baseURL }) => {
  let me = ME;
  await page
    .context()
    .addCookies([
      { name: 'gymos_hint', value: `${nowS() + 900}.${nowS() + 86_400}`, url: baseURL ?? '' },
    ]);
  await page.route('**/v1/**', (route) => {
    if (new URL(route.request().url()).pathname !== '/v1/me')
      return route.fulfill({ status: 404, json: { error: 'not in this test' } });
    if (route.request().method() === 'PATCH') {
      const { unitPrefs } = route.request().postDataJSON() as { unitPrefs: object };
      me = { ...me, unitPrefs: { ...me.unitPrefs, ...unitPrefs } };
    }
    return route.fulfill({ json: me });
  });
  await page.goto('/settings');
  const live = page.locator('[aria-live="polite"]').filter({ hasText: 'Saved.' });
  await page.getByText('lb', { exact: true }).click();
  await expect(live).toHaveCount(1);
  await live.evaluate((region) => {
    new MutationObserver(() => {
      region.setAttribute('data-said-again', region.textContent ?? '');
    }).observe(region, { childList: true, characterData: true, subtree: true });
  });
  await page.getByText('kg', { exact: true }).click();
  await expect(live).toHaveAttribute('data-said-again', 'Saved.');
});
