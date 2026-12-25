import { expect, test } from '@playwright/test';

const PAGES = [
  '/login',
  '/signup',
  '/forgot-password',
  '/',
  '/clients',
  '/clients/new',
  '/notifications',
  '/tools',
  '/settings',
];
const REPORT_PREFIX = 'content rule broken: ';

for (const path of PAGES) {
  test(`${path} breaks none of the page's content rules`, async ({ page, context }) => {
    const now = Math.floor(Date.now() / 1000);
    const signedIn = !['/login', '/signup', '/forgot-password'].includes(path);
    if (signedIn) {
      await context.addCookies([
        {
          name: 'gymos_hint',
          value: `${now + 900}.${now + 86_400}`,
          domain: '127.0.0.1',
          path: '/',
        },
      ]);
    }
    await page.route('**/v1/**', (route) => route.fulfill({ status: 503, json: {} }));
    const reports: string[] = [];
    page.on('console', (message) => {
      if (message.text().startsWith(REPORT_PREFIX)) reports.push(message.text());
    });
    await page.addInitScript((prefix) => {
      document.addEventListener('securitypolicyviolation', (event) => {
        console.info(`${prefix}${event.effectiveDirective} ${event.blockedURI}`);
      });
    }, REPORT_PREFIX);

    const response = await page.goto(path, { waitUntil: 'networkidle' });

    expect(response?.headers()['content-security-policy-report-only']).toContain('script-src');
    expect(new URL(page.url()).pathname).toBe(path);
    expect(reports).toEqual([]);
  });
}
