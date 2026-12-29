import { expect, test } from '@playwright/test';

const nowS = () => Math.floor(Date.now() / 1000);
const ANSWERS: Record<string, unknown> = {
  '/v1/me': {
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
  },
  '/v1/config/public': {},
  '/v1/intake-drafts/d1': {
    id: 'd1',
    step: 2,
    data: {
      client: { name: 'Demo client', heightCm: 170, activityLevel: 1.55 },
      vitals: { weightKg: 70 },
    },
    createdAt: '2026-12-01T00:00:00Z',
    updatedAt: '2026-12-01T00:00:00Z',
  },
};

test('Continue opens the closed measurements section on the field it refuses', async ({
  page,
  baseURL,
}) => {
  await page
    .context()
    .addCookies([
      { name: 'gymos_hint', value: `${nowS() + 900}.${nowS() + 86_400}`, url: baseURL ?? '' },
    ]);
  await page.route('**/v1/**', (route) => {
    const json = ANSWERS[new URL(route.request().url()).pathname];
    return json === undefined
      ? route.fulfill({ status: 404, json: { error: 'not in this test' } })
      : route.fulfill({ json });
  });
  await page.goto('/clients/new?draft=d1');
  const section = page.getByRole('button', { name: 'Add measurements' });
  const waist = page.getByRole('textbox', { name: /^Waist/ });
  await section.click();
  await waist.fill('abc');
  await section.click();
  await expect(waist).toBeHidden();
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(section).toHaveAttribute('aria-expanded', 'true');
  await expect(waist).toBeFocused();
});
