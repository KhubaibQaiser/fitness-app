import { expect, test, type Browser, type BrowserContextOptions } from '@playwright/test';

const open = async (browser: Browser, options: BrowserContextOptions & { stored?: boolean }) => {
  const { stored = false, ...context } = options;
  const ctx = await browser.newContext(context);
  const later = Math.floor(Date.now() / 1000) + 3600;
  await ctx.addCookies([
    { name: 'gymos_hint', value: `${later}.${later}`, url: 'http://127.0.0.1:3000' },
  ]);
  const page = await ctx.newPage();
  const requests: string[] = [];
  page.on('request', (request) => requests.push(new URL(request.url()).pathname));
  await page.route('**/v1/**', () => undefined);
  await page.route('**/_next/**/*.js', (route) => route.abort());
  if (stored) {
    await page.addInitScript(() =>
      localStorage.setItem('gymos.tenantBrand', JSON.stringify({ light: {}, dark: {} })),
    );
  }
  await page.goto('/', { waitUntil: 'load' });
  return { ctx, page, requests };
};

for (const theme of ['light', 'dark'] as const) {
  test(`the ${theme} splash draws the scene, the two words and the app sky`, async ({
    browser,
  }) => {
    const { ctx, page, requests } = await open(browser, {
      colorScheme: theme,
      reducedMotion: 'reduce',
    });
    const splash = page.locator('.brand-splash');
    await expect(splash).toBeVisible();
    await expect(splash.getByText('GymOS', { exact: true })).toBeVisible();
    await expect(splash.getByText('Coach', { exact: true })).toBeVisible();
    await expect(splash.locator('.brand-splash-scene')).toHaveAttribute('aria-hidden', 'true');
    await expect(splash.locator('.gd-pool')).toHaveCount(2);
    for (const pool of ['sun', 'cool']) {
      const expected = await page
        .locator('html')
        .evaluate((root, name) => root.style.getPropertyValue(name), `--splash-${pool}-${theme}`);
      expect(expected).not.toBe('');
      await expect(splash.locator(`.gd-pool[data-pool='${pool}']`)).toHaveCSS(
        '--gd-pool-c',
        expected,
      );
    }
    await expect.poll(() => requests).toContain(`/splash-scene-${theme}.svg`);
    await ctx.close();
  });
}

test('the words move in once, and stand still under reduced motion', async ({ browser }) => {
  for (const reducedMotion of ['no-preference', 'reduce'] as const) {
    const { ctx, page } = await open(browser, { reducedMotion });
    const delays = await page
      .locator('.brand-splash p')
      .evaluateAll((words) =>
        words.map((word) => word.getAnimations().map((a) => a.effect?.getTiming().delay)),
      );
    expect(delays).toEqual(reducedMotion === 'reduce' ? [[], []] : [[760], [860]]);
    await ctx.close();
  }
});

test('with a stored brand there is no splash and its picture is never fetched', async ({
  browser,
}) => {
  const { ctx, page, requests } = await open(browser, { stored: true });
  await expect(page.locator('.brand-splash')).toBeHidden();
  expect(requests.filter((path) => path.startsWith('/splash'))).toEqual([]);
  await ctx.close();
});
