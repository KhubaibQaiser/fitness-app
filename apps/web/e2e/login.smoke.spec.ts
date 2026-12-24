import { expect, test } from '@playwright/test';

test('login screen renders without an API', async ({ page }) => {
  await page.goto('/login');
  await expect(
    page.getByRole('heading', { level: 1, name: 'Sign in to your coaching workstation.' }),
  ).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Email' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Sign in', exact: true })).toBeVisible();
});

test('submit is never disabled: an empty form says what is missing', async ({ page }) => {
  await page.goto('/login');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByText('Enter your email address.').first()).toBeVisible();
  await expect(page.getByText('Enter your password.').first()).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Email' })).toBeFocused();
  await expect(page.getByRole('textbox', { name: 'Email' })).toHaveAttribute(
    'aria-invalid',
    'true',
  );
});

test('the theme toggle changes the app theme and stays across the public routes', async ({
  page,
}) => {
  await page.goto('/login');
  await page.getByRole('button', { name: 'Switch to dark theme' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  // The name says what a press does now.
  await expect(page.getByRole('button', { name: 'Switch to light theme' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Switch to dark theme' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Create coach account' }).click();
  await expect(page).toHaveURL(/\/signup$/);
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.getByRole('button', { name: 'Switch to light theme' })).toBeVisible();
  await page.goto('/forgot-password');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.getByRole('button', { name: 'Switch to light theme' })).toBeVisible();
  await page.getByRole('button', { name: 'Switch to light theme' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await expect(page.getByRole('button', { name: 'Switch to dark theme' })).toBeVisible();
});

test('the one panel stays mounted from sign in to create account and back', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/login');
  await page.getByRole('textbox', { name: 'Email' }).fill('coach@example.com');
  const panel = await page
    .getByRole('group', { name: 'Sign in to your coaching workstation.' })
    .elementHandle();
  await page.getByRole('button', { name: 'Create coach account' }).click();
  await expect(
    page.getByRole('heading', { level: 1, name: 'Create your coaching workspace.' }),
  ).toBeVisible();
  await expect(page).toHaveURL(/\/signup$/);
  expect(await panel?.evaluate((node) => node.isConnected)).toBe(true);
  // The email follows the coach between sign in and reset, never into sign-up.
  await expect(page.locator('#signup-email')).toHaveValue('');
  await page.goBack();
  await expect(page.getByRole('button', { name: 'Sign in', exact: true })).toBeVisible();
  expect(await panel?.evaluate((node) => node.isConnected)).toBe(true);
});

test('the email typed at sign in follows the coach to forgot password', async ({ page }) => {
  await page.goto('/login');
  await page.getByRole('textbox', { name: 'Email' }).fill('coach@example.com');
  await page.getByRole('button', { name: 'Forgot password?' }).click();
  await expect(page).toHaveURL(/\/forgot-password$/);
  // By id: for 100 ms the leaving content's copy still holds the old Email input.
  await expect(page.locator('#forgot-email')).toHaveValue('coach@example.com');
});
