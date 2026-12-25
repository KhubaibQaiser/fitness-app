import { expect, test, type Locator, type Page } from '@playwright/test';
import answers from './fixtures/client-with-plan.json' with { type: 'json' };

const PARAGRAPH =
  '<p>Slept <b>badly</b> this week. Sending the <a href="https://example.com/sleep">sleep guide</a>, wants to <i>drop</i> the Thursday session and walk instead.</p>';
const LIST = '<ul><li>Walk after dinner</li><li>Two litres of water</li><li>Bed by 11</li></ul>';
const LINK = '<p>Read the <a href="https://example.com/sleep">sleep guide</a> &amp; reply.</p>';

const PHONE = { width: 390, height: 844 };
const DESKTOP = { width: 1440, height: 900 };
const LINE = 20;

const flagged = (bodies: readonly string[]) => ({
  clientId: 'demo-1',
  clientName: 'Demo client one',
  weights: [84.2, 84, 83.9, 83.6].map((kg, i) => ({ kg, at: `2026-12-0${i + 1}` })),
  notes: bodies.map((body, i) => ({ id: `n-${i}`, body, createdAt: `2026-12-${20 - i}` })),
  livePlan: null,
  reason: { kind: 'RED_FLAG', since: '2026-12-22' },
  detail: null,
});
const byPath: Readonly<Record<string, object>> = answers;

const openToday = async (
  page: Page,
  size: { width: number; height: number },
  bodies: readonly string[],
) => {
  const now = Math.floor(Date.now() / 1000);
  const value = `${now + 900}.${now + 86_400}`;
  await page.setViewportSize(size);
  await page.addInitScript((hint) => {
    document.cookie = `gymos_hint=${hint}; path=/`;
  }, value);
  await page.route('**/v1/**', (route) => {
    const { pathname } = new URL(route.request().url());
    const today = {
      groups: {
        redFlags: [flagged(bodies)],
        plansBlocked: [],
        overdue: [],
        dueToday: [],
        drafts: [],
      },
      nextDueOn: null,
      week: { done: 3, total: 9 },
    };
    const json = pathname === '/v1/today' ? today : byPath[pathname];
    return json === undefined
      ? route.fulfill({ status: 404, json: { error: 'not in this test' } })
      : route.fulfill({ json });
  });
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Review check-in' })).toBeVisible();
};

const lastNote = (page: Page) => page.getByTestId('today-last-note');
const earlier = (page: Page) => page.getByTestId('today-earlier-note');
const turnCard = (page: Page) =>
  page.getByRole('button', { name: /Demo client one$/ }).filter({ visible: true });

const stillBox = async (target: Locator) => {
  let last = await target.boundingBox();
  await expect(async () => {
    const before = last;
    await target.page().waitForTimeout(200);
    last = await target.boundingBox();
    expect(last).not.toBeNull();
    expect(last).toEqual(before);
  }).toPass();
  return last;
};

test('the last note shows its formatting on one line, with no tags and no link (B37)', async ({
  page,
}) => {
  await openToday(page, PHONE, [PARAGRAPH]);
  const note = lastNote(page);
  await expect(note.locator('b')).toHaveText('badly');
  await expect(note.locator('i')).toHaveText('drop');
  await expect(note).not.toContainText('<');
  await expect(note).toContainText('sleep guide');
  await expect(note.locator('a')).toHaveCount(0);
  await expect.poll(async () => (await note.boundingBox())?.height).toBe(LINE);
  await expect(page.getByText('Last note, 20 Dec.', { exact: true })).toBeVisible();
});

for (const [kind, body] of [
  ['a list', LIST],
  ['an older plain note', 'Travelling for work.\nWill weigh in on Sunday.'],
] as const)
  test(`the last note keeps to one line: ${kind}`, async ({ page }) => {
    await openToday(page, PHONE, [body]);
    await expect(lastNote(page)).toBeVisible();
    await expect.poll(async () => (await lastNote(page).boundingBox())?.height).toBe(LINE);
    await expect(lastNote(page)).not.toContainText('<');
  });

test('earlier notes show whole, with their lists, beside the card on desktop', async ({ page }) => {
  await openToday(page, DESKTOP, ['<p>Test</p>', LIST, 'Missed two sessions.']);
  await expect(earlier(page)).toHaveCount(2);
  await expect(earlier(page).first().locator('li')).toHaveText([
    'Walk after dinner',
    'Two litres of water',
    'Bed by 11',
  ]);
  await expect.poll(async () => (await earlier(page).first().boundingBox())?.height).toBe(3 * LINE);
  await expect(earlier(page).last()).toHaveText('Missed two sessions.');
});

for (const [place, size] of [
  ['beside the card on desktop', DESKTOP],
  ["on the card's back on a phone", PHONE],
] as const)
  test(`a link in an earlier note shows its address, then opens: ${place}`, async ({
    page,
    context,
  }) => {
    await context.route('https://example.com/**', (route) => route.fulfill({ body: 'opened' }));
    await openToday(page, size, ['<p>Test</p>', LINK]);
    if (size === PHONE) await turnCard(page).click();
    const note = earlier(page).first();
    const link = note.getByRole('link', { name: 'sleep guide' });
    await expect(link).toBeVisible();
    await expect(note).toContainText('& reply.');
    const before = await stillBox(link);
    await link.click();
    await expect(note).toContainText('https://example.com/sleep');
    expect(await stillBox(link)).toEqual(before);
    const opened = context.waitForEvent('page');
    await link.click();
    expect((await opened).url()).toBe('https://example.com/sleep');
  });

const LONG = `${LINK}${'<p>Walked after dinner and slept well.</p>'.repeat(20)}`;

test('the address stays in sight on a phone when the note runs past the card', async ({ page }) => {
  await openToday(page, PHONE, ['<p>Test</p>', LONG]);
  await turnCard(page).click();
  const link = earlier(page).first().getByRole('link', { name: 'sleep guide' });
  const before = await stillBox(link);
  await link.click();
  const address = await page.getByText('https://example.com/sleep', { exact: true }).boundingBox();
  const act = await page.getByRole('button', { name: 'Review check-in' }).boundingBox();
  if (address === null || act === null) throw new Error('the address or the action is not drawn');
  expect(address.y + address.height).toBeLessThan(act.y);
  expect(await link.boundingBox()).toEqual(before);
});

test('focus on a link past the card leaves the name and the turn button in place', async ({
  page,
}) => {
  const last = `${'<p>Walked after dinner and slept well.</p>'.repeat(20)}${LINK}`;
  await openToday(page, PHONE, ['<p>Test</p>', last]);
  await turnCard(page).click();
  const turn = page.getByRole('button', { name: /^Turn back/ });
  const before = await stillBox(turn);
  await earlier(page).first().getByRole('link', { name: 'sleep guide' }).focus();
  expect(await stillBox(turn)).toEqual(before);
});

test('a drag that starts on a link moves nothing', async ({ page }) => {
  await openToday(page, PHONE, ['<p>Test</p>', LINK]);
  await turnCard(page).click();
  const link = earlier(page).first().getByRole('link', { name: 'sleep guide' });
  const before = await stillBox(link);
  if (before === null) throw new Error('the link is not drawn');
  await page.mouse.move(before.x + 10, before.y + 10);
  await page.mouse.down();
  await page.mouse.move(before.x + 140, before.y + 10, { steps: 8 });
  expect(await link.boundingBox()).toEqual(before);
  await page.mouse.up();
  await expect(page).toHaveURL(/\/$/);
});

test('a second press at the same spot opens a link the address covers', async ({
  page,
  context,
}) => {
  await context.route('https://example.com/**', (route) => route.fulfill({ body: 'opened' }));
  const url = `https://example.com/${'sleep-'.repeat(13)}guide`;
  const line = '<p>Walked after dinner and slept well.</p>';
  const body = `${line.repeat(8)}<p>Read the <a href="${url}">sleep guide</a>.</p>${line.repeat(14)}`;
  await openToday(page, PHONE, ['<p>Test</p>', body]);
  await turnCard(page).click();
  const box = await stillBox(earlier(page).first().getByRole('link', { name: 'sleep guide' }));
  if (box === null) throw new Error('the link is not drawn');
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  await page.mouse.click(x, y);
  const address = await page.getByText(url, { exact: true }).boundingBox();
  if (address === null) throw new Error('the address is not drawn');
  expect(address.y).toBeLessThan(y);
  expect(address.y + address.height).toBeGreaterThan(y);
  const opened = context.waitForEvent('page');
  await page.mouse.click(x, y);
  expect((await opened).url()).toBe(url);
  await expect(page.getByRole('button', { name: /^Turn back/ })).toBeVisible();
});
