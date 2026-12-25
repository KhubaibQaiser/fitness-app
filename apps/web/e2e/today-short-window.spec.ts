import { expect, test, type Page } from '@playwright/test';
import answers from './fixtures/client-with-plan.json' with { type: 'json' };

const NAME = 'Demo client one';
const REASON = 'Very high blood pressure at the 22 Dec check-in. Nobody has reviewed it yet.';

const flagged = {
  clientId: 'demo-1',
  clientName: NAME,
  weights: [84.2, 84, 83.9, 83.6].map((kg, i) => ({ kg, at: `2026-12-0${i + 1}` })),
  notes: [],
  livePlan: null,
  reason: { kind: 'RED_FLAG', since: '2026-12-22' },
  detail: {
    kind: 'RED_FLAG',
    checkInId: 'k-1',
    scheduledFor: '2026-12-22',
    flags: ['BP_CRISIS'],
    reading: { flag: 'BP_CRISIS', systolic: 200, diastolic: 125 },
    moreFlags: 0,
  },
};
const byPath: Readonly<Record<string, object>> = answers;
const todayOf = (redFlags: readonly object[]) => ({
  groups: { redFlags, plansBlocked: [], overdue: [], dueToday: [], drafts: [] },
  nextDueOn: null,
  week: { done: 3, total: 9 },
});

const SECOND = 'Demo client two';
const second = { ...flagged, clientId: 'demo-2', clientName: SECOND };

const openToday = async (page: Page, width: number, height: number, clients = [flagged]) => {
  const now = Math.floor(Date.now() / 1000);
  await page.setViewportSize({ width, height });
  await page
    .context()
    .addCookies([
      { name: 'gymos_hint', value: `${now + 900}.${now + 86_400}`, url: 'http://127.0.0.1:3000' },
    ]);
  await page.route('**/v1/**', (route) => {
    const { pathname } = new URL(route.request().url());
    const json = pathname === '/v1/today' ? todayOf(clients) : byPath[pathname];
    return json === undefined
      ? route.fulfill({ status: 404, json: { error: 'not in this test' } })
      : route.fulfill({ json });
  });
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Review check-in' })).toBeVisible();
};

const roomAboveDock = async (page: Page, name: string) => {
  const button = await page.getByRole('button', { name }).boundingBox();
  const dock = await page.getByRole('navigation', { name: 'Main' }).boundingBox();
  if (button === null || dock === null) throw new Error(`"${name}" or the dock is not drawn`);
  return dock.y - button.y - button.height;
};

const scrollRoom = (page: Page) =>
  page.locator('[data-gd-scroll]').evaluate((el) => el.scrollHeight - el.clientHeight);

for (const [label, width, height] of [
  ['200% zoom of 1440 x 900', 720, 450],
  ['a phone in landscape', 844, 390],
  ['a small phone', 375, 553],
  ['a short desktop window', 1280, 500],
] as const)
  test(`the red flag card keeps the name, the reading and the reason: ${label} (#700)`, async ({
    page,
  }) => {
    await openToday(page, width, height);
    const deck = page.getByTestId('today-block-deck');
    for (const words of [NAME, '200/125', REASON]) {
      const line = deck.getByText(words, { exact: true }).last();
      await expect(async () => {
        await line.scrollIntoViewIfNeeded();
        await expect(line).toBeInViewport({ ratio: 0.99, timeout: 500 });
      }).toPass({ timeout: 10_000 });
      const [text, card] = [await line.boundingBox(), await deck.boundingBox()];
      if (text === null || card === null) throw new Error(`"${words}" is not drawn`);
      expect(text.y + text.height).toBeLessThanOrEqual(card.y + card.height);
    }
  });

for (const [width, height] of [
  [390, 617],
  [390, 600],
  [375, 553],
] as const) {
  test(`the keyboard brings Skip and the main button clear of the dock at ${width} x ${height}`, async ({
    page,
  }) => {
    await openToday(page, width, height);
    for (const name of ['Skip', 'Review check-in']) {
      const button = page.getByRole('button', { name });
      for (let stop = 0; stop < 20; stop += 1) {
        await page.keyboard.press('Tab');
        if (await button.evaluate((el) => el === document.activeElement)) break;
      }
      await expect(button).toBeFocused();
      await expect.poll(() => roomAboveDock(page, name)).toBeGreaterThanOrEqual(0);
    }
  });

  test(`scrolling brings the main button clear of the dock at ${width} x ${height}`, async ({
    page,
  }) => {
    await openToday(page, width, height);
    await page.mouse.move(width / 2, height / 2);
    await page.mouse.wheel(0, 400);
    await expect.poll(() => roomAboveDock(page, 'Review check-in')).toBeGreaterThanOrEqual(0);
  });
}

for (const [width, height] of [
  [390, 664],
  [390, 662],
  [393, 659],
  [375, 647],
  [390, 640],
  [360, 640],
  [375, 629],
  [390, 618],
] as const)
  test(`Today opens with the whole card and its buttons above the dock at ${width} x ${height}`, async ({
    page,
  }) => {
    await openToday(page, width, height);
    expect(await scrollRoom(page)).toBe(0);
    for (const name of ['Skip', 'Review check-in'])
      expect(await roomAboveDock(page, name)).toBeGreaterThanOrEqual(0);
    const deck = page.getByTestId('today-block-deck');
    for (const words of [NAME, '200/125', REASON, '4 Dec'])
      await expect
        .poll(async () => {
          const card = await deck.boundingBox();
          const text = await deck.getByText(words, { exact: true }).last().boundingBox();
          if (card === null || text === null) throw new Error(`"${words}" is not drawn`);
          return card.y + card.height - text.y - text.height;
        })
        .toBeGreaterThanOrEqual(0);
  });

for (const [width, height] of [
  [390, 844],
  [1280, 720],
  [1440, 900],
] as const)
  test(`Today does not scroll at ${width} x ${height}`, async ({ page }) => {
    await openToday(page, width, height);
    expect(await scrollRoom(page)).toBe(0);
  });

test('a finger on the card scrolls a short window and does not skip the client', async ({
  browser,
}) => {
  const page = await browser.newPage({ hasTouch: true, isMobile: true });
  await openToday(page, 844, 390);
  const finger = { x: 422, y: 280 };
  await expect
    .poll(() =>
      page.evaluate(({ x, y }) => {
        const under = document.elementsFromPoint(x, y);
        return under.some((el) => getComputedStyle(el).touchAction === 'pan-y');
      }, finger),
    )
    .toBe(true);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [finger] });
  for (let y = finger.y - 10; y >= 80; y -= 10)
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ x: finger.x, y }],
    });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await expect
    .poll(() => page.locator('[data-gd-scroll]').evaluate((el) => el.scrollTop))
    .toBeGreaterThan(100);
  await expect(
    page.getByTestId('today-block-deck').getByText(NAME, { exact: true }).last(),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: 'Review check-in' })).toBeVisible();
  await page.close();
});

const scrollTop = (page: Page) => page.locator('[data-gd-scroll]').evaluate((el) => el.scrollTop);

const expectOnTop = (page: Page, name: string) =>
  expect(
    page.getByRole('button', { name: new RegExp(`for ${name}$`), disabled: false }),
  ).toHaveCount(1);

test('Down and Up scroll at 200% zoom and only Skip skips (#700)', async ({ page }) => {
  await openToday(page, 720, 450, [flagged, second]);
  await expectOnTop(page, NAME);
  await page.keyboard.press('ArrowDown');
  await expect.poll(() => scrollTop(page)).toBeGreaterThan(0);
  await expectOnTop(page, NAME);
  await page.keyboard.press('ArrowUp');
  await expect.poll(() => scrollTop(page)).toBe(0);
  await expectOnTop(page, NAME);
  await page.getByRole('button', { name: 'Skip' }).click();
  await expectOnTop(page, SECOND);
});

test('a mouse drag up on the card scrolls at 200% zoom and does not skip (#700)', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openToday(page, 720, 450, [flagged, second]);
  await expectOnTop(page, NAME);
  await page.mouse.move(360, 330);
  await page.mouse.down();
  await page.mouse.move(360, 130, { steps: 10 });
  await page.mouse.up();
  await expect.poll(() => scrollTop(page)).toBe(200);
  await expectOnTop(page, NAME);
});

test('Up still skips and Down steps back where Today does not scroll', async ({ page }) => {
  await openToday(page, 390, 844, [flagged, second]);
  await expectOnTop(page, NAME);
  await page.keyboard.press('ArrowUp');
  await expectOnTop(page, SECOND);
  await page.keyboard.press('ArrowDown');
  await expectOnTop(page, NAME);
});
