import { expect, test, type Page } from '@playwright/test';
import answers from './fixtures/client-with-plan.json' with { type: 'json' };
import { standInPostHog, type Sent } from './posthog-stand-in';

const byPath: Readonly<Record<string, object>> = answers;
const { client } = answers['/v1/clients/01a2a408-fb28-709e-a4cb-e02dca5c0557'];
const PERSONAL = ['Zubaida', 'zubaida', '300 0000000', client.id, client.name];

const signedIn = async (page: Page) => {
  const now = Math.floor(Date.now() / 1000);
  await page.context().addCookies([
    {
      name: 'gymos_hint',
      value: `${now + 900}.${now + 86_400}`,
      url: 'http://127.0.0.1:3000',
    },
  ]);
  await page.route('**/v1/**', (route) => {
    const json = byPath[new URL(route.request().url()).pathname];
    return json === undefined ? route.fulfill({ status: 503, json: {} }) : route.fulfill({ json });
  });
};

const throwError = (page: Page) =>
  page.evaluate(() => {
    setTimeout(() => {
      throw new TypeError('Zubaida Testwala zubaida@example.com');
    });
  });

const storedByPostHog = async (page: Page) => {
  const stored = await page.evaluate(() => [
    ...Object.keys(localStorage),
    ...Object.keys(sessionStorage),
  ]);
  const cookies = (await page.context().cookies()).map((cookie) => cookie.name);
  return [...stored, ...cookies].filter((key) => /^(__)?ph_/.test(key));
};

const everything = (sent: Sent[]) => JSON.stringify(sent);

const expectNothingPersonal = (sent: Sent[]) => {
  for (const value of PERSONAL) expect(everything(sent)).not.toContain(value);
  for (const { headers } of sent) {
    expect(headers.cookie).toBeUndefined();
    expect(headers.referer ?? 'http://127.0.0.1:3000/').toBe('http://127.0.0.1:3000/');
  }
};

test('an error on a client page leaves with the route pattern and nothing of the person', async ({
  page,
}) => {
  const sent = await standInPostHog(page);
  await signedIn(page);
  await page.goto(`/clients/${client.id}/meal-plan`, { waitUntil: 'networkidle' });
  await throwError(page);
  await expect.poll(() => sent.length).toBe(1);
  expect(everything(sent)).toContain('/clients/:id/meal-plan');
  expect(everything(sent)).toContain('TypeError');
  expectNothingPersonal(sent);
  expect(await storedByPostHog(page)).toEqual([]);
});

test('a rejected promise on a search address does not carry the search', async ({ page }) => {
  const sent = await standInPostHog(page);
  await signedIn(page);
  await page.goto('/clients?q=Zubaida%20Testwala', { waitUntil: 'networkidle' });
  await page.evaluate(() => {
    setTimeout(() => void Promise.reject(new RangeError('+92 300 0000000')));
  });
  await expect.poll(() => sent.length).toBe(1);
  expect(everything(sent)).toContain('RangeError');
  expect(everything(sent)).not.toContain('q=');
  expectNothingPersonal(sent);
});

test('typing and moving send nothing, and nothing is stored', async ({ page }) => {
  const sent = await standInPostHog(page);
  const hosts: string[] = [];
  page.on('request', (request) => hosts.push(new URL(request.url()).host));
  await page.goto('/login', { waitUntil: 'networkidle' });
  await page.getByRole('textbox', { name: 'Email' }).fill('zubaida@example.com');
  await page.getByRole('button', { name: 'Create coach account' }).click();
  await expect(page).toHaveURL(/\/signup$/);
  await page.waitForTimeout(5000);
  expect(sent).toEqual([]);
  expect(hosts.filter((host) => host.includes('posthog'))).toEqual([]);
  expect(await storedByPostHog(page)).toEqual([]);
});

test('with PostHog unreachable the page still works', async ({ page }) => {
  await standInPostHog(page);
  await page.route('**/eu.i.posthog.com/**', (route) => route.abort());
  await page.goto('/login', { waitUntil: 'networkidle' });
  await throwError(page);
  await page.getByRole('button', { name: 'Create coach account' }).click();
  await expect(page).toHaveURL(/\/signup$/);
});
