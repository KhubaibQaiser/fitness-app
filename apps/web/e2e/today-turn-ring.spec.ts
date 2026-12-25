import { expect, test, type Page } from '@playwright/test';
import answers from './fixtures/client-with-plan.json' with { type: 'json' };

const byPath: Readonly<Record<string, object>> = answers;
const flagged = {
  clientId: 'demo-1',
  clientName: 'Demo client one',
  weights: [84.2, 84, 83.9, 83.6].map((kg, i) => ({ kg, at: `2026-12-0${i + 1}` })),
  notes: [],
  livePlan: null,
  reason: { kind: 'RED_FLAG', since: '2026-12-22' },
  detail: null,
};
const today = {
  groups: { redFlags: [flagged], plansBlocked: [], overdue: [], dueToday: [], drafts: [] },
  nextDueOn: null,
  week: { done: 3, total: 9 },
};
const INK = { light: 'rgb(12, 31, 35)', dark: 'rgb(244, 248, 247)' } as const;

const openToday = async (page: Page) => {
  const now = Math.floor(Date.now() / 1000);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(
    (hint) => {
      document.cookie = `gymos_hint=${hint}; path=/`;
    },
    `${now + 900}.${now + 86_400}`,
  );
  await page.route('**/v1/**', (route) => {
    const { pathname } = new URL(route.request().url());
    const json = pathname === '/v1/today' ? today : byPath[pathname];
    return json === undefined
      ? route.fulfill({ status: 404, json: { error: 'not in this test' } })
      : route.fulfill({ json });
  });
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Review check-in' })).toBeVisible();
};

const ringOf = (page: Page, name: RegExp) =>
  page
    .getByRole('button', { name })
    .filter({ visible: true })
    .evaluate((button) => {
      const seat = button.firstElementChild;
      if (seat === null) throw new Error('The turn button has no seat.');
      const outline = getComputedStyle(seat);
      const reach = parseFloat(outline.outlineWidth) + parseFloat(outline.outlineOffset);
      const box = seat.getBoundingClientRect();
      const clips = (el: Element): Element =>
        getComputedStyle(el).overflow === 'hidden' || el.parentElement === null
          ? el
          : clips(el.parentElement);
      const card = clips(button).getBoundingClientRect();
      return {
        square: getComputedStyle(button).outlineStyle,
        style: outline.outlineStyle,
        color: outline.outlineColor,
        whole: box.top - reach >= card.top && box.right + reach <= card.right,
      };
    });

for (const scheme of ['light', 'dark'] as const)
  test.describe(scheme, () => {
    test.use({ colorScheme: scheme });

    test('the turn button shows a whole round ring on the keyboard, on both sides (B40)', async ({
      page,
    }) => {
      const ring = { square: 'none', style: 'solid', color: INK[scheme], whole: true };
      await openToday(page);
      const front = page
        .getByRole('button', { name: /^Turn the card over/ })
        .filter({ visible: true });
      await page.getByRole('button', { name: /^All/ }).focus();
      await expect(async () => {
        await page.keyboard.press('Tab');
        await expect(front).toBeFocused({ timeout: 100 });
      }).toPass();
      expect(await ringOf(page, /^Turn the card over/)).toEqual(ring);
      await page.keyboard.press('Enter');
      await expect(page.getByRole('button', { name: /^Turn back/ })).toBeFocused();
      expect(await ringOf(page, /^Turn back/)).toEqual(ring);
    });
  });

test('a press on the card turns it and asks for no ring (B40)', async ({ page }) => {
  await page.addInitScript(() => {
    const focus = HTMLElement.prototype.focus;
    HTMLElement.prototype.focus = function (options) {
      this.dataset.focusedWith = JSON.stringify(options);
      focus.call(this, options);
    };
  });
  await openToday(page);
  await page.getByText('Demo client one').filter({ visible: true }).first().click();
  const back = page.getByRole('button', { name: /^Turn back/ });
  await expect(back).toBeFocused();
  await expect(back).toHaveAttribute('data-focused-with', /"focusVisible":false/);
  expect(await ringOf(page, /^Turn back/)).toMatchObject({ square: 'none', style: 'none' });
});

test('the keyboard shows the ring after a press on the turn button (B40)', async ({ page }) => {
  await openToday(page);
  await page
    .getByRole('button', { name: /^Turn the card over/ })
    .filter({ visible: true })
    .click();
  await expect(page.getByRole('button', { name: /^Turn back/ })).toBeFocused();
  await page.keyboard.press('Enter');
  const front = page.getByRole('button', { name: /^Turn the card over/ }).filter({ visible: true });
  await expect(front).toBeFocused();
  expect(await ringOf(page, /^Turn the card over/)).toMatchObject({ style: 'solid' });
});

test.describe('with reduced motion', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });

  test('a keyboard turn moves focus and its ring to the side that shows (B40)', async ({
    page,
  }) => {
    await openToday(page);
    const front = page
      .getByRole('button', { name: /^Turn the card over/ })
      .filter({ visible: true });
    await page.keyboard.press('Tab');
    await front.focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('button', { name: /^Turn back/ })).toBeFocused();
    expect(await ringOf(page, /^Turn back/)).toMatchObject({ style: 'solid', whole: true });
    await page.keyboard.press('Enter');
    await expect(front).toBeFocused();
    expect(await ringOf(page, /^Turn the card over/)).toMatchObject({ style: 'solid' });
  });
});
