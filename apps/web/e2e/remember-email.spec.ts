import { expect, test, type Page } from '@playwright/test';

const EMAIL = 'coach@example.com';
const ME = {
  userId: 'coach-a',
  name: 'Coach',
  email: EMAIL,
  orgName: 'Org',
  locale: 'en-PK',
  unitPref: 'metric',
  unitPrefs: {},
  defaultCountry: 'PK',
  currencyPref: 'PKR',
  roles: ['coach'],
};

const answerSignIn = async (page: Page, isAccepted: boolean) => {
  await page.unrouteAll();
  await page.route('**/v1/**', (r) => {
    if (new URL(r.request().url()).pathname !== '/v1/auth/login')
      return r.fulfill({ status: 404, json: { error: 'not in this test' } });
    return isAccepted
      ? r.fulfill({ json: { expiresIn: 900, me: ME } })
      : r.fulfill({ status: 401, json: { code: 'INVALID_CREDENTIALS', title: 'Unauthorized' } });
  });
};
const stored = (page: Page) =>
  page.evaluate(() =>
    Object.entries(localStorage).filter(
      ([key, value]) => /email/i.test(key) || /example\.com|correct-horse/.test(value),
    ),
  );
const box = (page: Page) => page.getByRole('checkbox', { name: 'Remember my email' });
const notYou = (page: Page) => page.getByRole('button', { name: 'Not you? Forget this email' });
const signIn = async (page: Page) => {
  await page.locator('#signin-password').fill('correct-horse');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
};

test('"Remember my email" keeps only the email, only after a sign-in that worked', async ({
  page,
}) => {
  await answerSignIn(page, false);
  await page.goto('/login');
  await expect(box(page)).not.toBeChecked();
  await expect(notYou(page)).toHaveCount(0);
  await page.locator('#signin-email').fill(EMAIL);
  await page.getByText('Remember my email').click();
  await expect(box(page)).toBeChecked();
  await signIn(page);
  await expect(page.locator('#signin-password')).toHaveAttribute('aria-invalid', 'true');
  expect(await stored(page)).toEqual([]);

  await answerSignIn(page, true);
  await signIn(page);
  await page.waitForURL((u) => u.pathname !== '/login');
  expect(await stored(page)).toEqual([['gymos.rememberedEmail', EMAIL]]);

  await page.goto('/login');
  await expect(page.locator('#signin-email')).toHaveValue(EMAIL);
  await expect(page.locator('#signin-password')).toHaveValue('');
  await expect(box(page)).toBeChecked();
  await expect(page.locator('#signin-password')).toBeFocused();

  await page.locator('#signin-password').fill('correct-horse');
  await notYou(page).click();
  await expect(page.locator('#signin-email')).toHaveValue('');
  await expect(page.locator('#signin-password')).toHaveValue('');
  await expect(page.locator('#signin-email')).toBeFocused();
  await expect(box(page)).not.toBeChecked();
  await expect(notYou(page)).toHaveCount(0);
  expect(await stored(page)).toEqual([]);
});

test('a sign-in with the box unticked removes the remembered email', async ({ page }) => {
  await answerSignIn(page, true);
  await page.goto('/login');
  await page.evaluate((email) => localStorage.setItem('gymos.rememberedEmail', email), EMAIL);
  await page.reload();
  await expect(box(page)).toBeChecked();
  await box(page).press('Space');
  await expect(box(page)).not.toBeChecked();
  await signIn(page);
  await page.waitForURL((u) => u.pathname !== '/login');
  expect(await stored(page)).toEqual([]);
});

test('another email typed over the remembered one is not kept without a tick', async ({ page }) => {
  await answerSignIn(page, true);
  await page.goto('/login');
  await page.evaluate((email) => localStorage.setItem('gymos.rememberedEmail', email), EMAIL);
  await page.reload();
  await expect(box(page)).toBeChecked();
  await page.locator('#signin-email').fill('other@example.com');
  await expect(box(page)).not.toBeChecked();
  await signIn(page);
  await page.waitForURL((u) => u.pathname !== '/login');
  expect(await stored(page)).toEqual([]);
});

test('a tick for the new email stays when it is corrected on "Forgot password"', async ({
  page,
}) => {
  await answerSignIn(page, true);
  await page.goto('/login');
  await page.evaluate((email) => localStorage.setItem('gymos.rememberedEmail', email), EMAIL);
  await page.reload();
  await page.locator('#signin-email').fill('other@exampl.com');
  await page.getByText('Remember my email').click();
  await expect(box(page)).toBeChecked();
  await page.getByRole('button', { name: 'Forgot password?' }).click();
  await expect(page.locator('#forgot-email')).toHaveValue('other@exampl.com');
  await page.locator('#forgot-email').fill('other@example.com');
  await page.getByRole('button', { name: 'Back to sign in' }).click();
  await expect(page.locator('#signin-email')).toHaveValue('other@example.com');
  await expect(box(page)).toBeChecked();
});
