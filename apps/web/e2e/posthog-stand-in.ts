import type { Page } from '@playwright/test';

export type Sent = { url: string; headers: Record<string, string>; body: string };

export const standInPostHog = async (page: Page): Promise<Sent[]> => {
  const sent: Sent[] = [];
  await page.addInitScript(() => {
    Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false });
    Object.defineProperty(Navigator.prototype, 'userAgentData', { get: () => undefined });
  });
  await page.route('**/eu.i.posthog.com/**', async (route) => {
    const request = route.request();
    sent.push({
      url: request.url(),
      headers: await request.allHeaders(),
      body: request.postData() ?? '',
    });
    await route.fulfill({
      json: {},
      headers: {
        'access-control-allow-origin': 'http://127.0.0.1:3000',
        'access-control-allow-credentials': 'true',
      },
    });
  });
  return sent;
};
