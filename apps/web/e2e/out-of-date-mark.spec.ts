import { expect, test, type Page } from '@playwright/test';
import answers from './fixtures/client-with-plan.json' with { type: 'json' };

const byPath: Readonly<Record<string, object>> = answers;
const CLIENT = '01a2a408-fb28-709e-a4cb-e02dca5c0557';
const NOTES = `/v1/clients/${CLIENT}/notes`;
const NOW = Date.parse('2026-12-23T14:00:00Z');

const openWithOldNotes = async (page: Page, width: number) => {
  let isBroken = false;
  let reads = 0;
  const now = Math.floor(Date.now() / 1000);
  await page.setViewportSize({ width, height: 900 });
  await page.clock.setFixedTime(NOW);
  await page.context().addCookies([
    {
      name: 'gymos_hint',
      value: `${Math.floor(NOW / 1000) + 9000}.${Math.floor(NOW / 1000) + 86_400}`,
      url: 'http://127.0.0.1:3000',
      expires: now + 86_400,
    },
  ]);
  await page.route('**/v1/**', (route) => {
    const { pathname } = new URL(route.request().url());
    if (pathname === NOTES) {
      reads += 1;
      if (isBroken) return route.fulfill({ status: 500, json: { status: 500, code: 'INTERNAL' } });
    }
    const json = byPath[pathname];
    return json === undefined
      ? route.fulfill({ status: 404, json: { error: 'not in this test' } })
      : route.fulfill({ json });
  });
  await page.goto(`/clients/${CLIENT}`);
  const notes = page.getByRole('region', { name: 'Notes' });
  await expect(notes.getByText('Prefers training in the morning.')).toBeVisible();
  isBroken = true;
  await page.clock.setFixedTime(NOW + 60_000);
  await page.evaluate(() => {
    document.dispatchEvent(new Event('visibilitychange', { bubbles: true }));
  });
  await expect(notes.getByRole('status')).toContainText('Out of date', { timeout: 15_000 });
  return {
    notes,
    reads: () => reads,
    mend: () => {
      isBroken = false;
    },
  };
};

const setInner = (page: Page, inner: number) =>
  page.getByRole('region', { name: 'Notes' }).evaluate((el, px) => {
    if (!(el instanceof HTMLElement)) throw new Error('Notes is not an HTML element');
    el.style.boxSizing = 'content-box';
    el.style.width = `${px}px`;
  }, inner);

test('the mark sits beside the title at 320, 390 and 1440 (shared 9.61)', async ({ page }) => {
  const { notes } = await openWithOldNotes(page, 320);
  const title = notes.getByRole('heading', { name: 'Notes' });
  const again = notes.getByRole('button', { name: 'Try again', exact: true });
  for (const width of [320, 390, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(async () => {
      const [a, b] = [await title.boundingBox(), await again.boundingBox()];
      if (a === null || b === null) throw new Error('the title or the mark is not drawn');
      expect(a.y).toBe(b.y);
    }).toPass();
  }
});

test('the mark steps down with the width of its part (shared 9.61)', async ({ page }) => {
  const { notes } = await openWithOldNotes(page, 1440);
  const title = notes.getByRole('heading', { name: 'Notes' });
  const words = notes.getByText('Out of date', { exact: true });
  const again = notes.getByRole('button', { name: 'Try again', exact: true });
  const disc = notes.getByRole('button', { name: 'Out of date. Try again' });
  const at = async (inner: number) => {
    await setInner(page, inner);
    const box = async (of: typeof title) => {
      const found = (await of.isVisible()) ? await of.boundingBox() : null;
      return found === null ? null : { x: found.x, y: found.y, end: found.x + found.width };
    };
    const t = await title.boundingBox();
    if (t === null) throw new Error('Notes has no title');
    return { t, w: await box(words), a: await box(again), d: await box(disc) };
  };

  for (const inner of [326, 230]) {
    const { t, w, a, d } = await at(inner);
    expect(d).toBeNull();
    expect(w?.y).toBe(t.y);
    expect(a?.end).toBeCloseTo(t.x + inner, 0);
  }
  for (const inner of [218, 165]) {
    const { t, w, a, d } = await at(inner);
    expect(d).toBeNull();
    expect(w?.x).toBeCloseTo(t.x + 26, 0);
    expect(w?.y).toBeCloseTo(t.y + t.height + 12, 0);
    expect(a?.y).toBe(w?.y);
  }
  for (const inner of [164, 149, 97]) {
    const { t, w, a, d } = await at(inner);
    expect(d).toBeNull();
    expect(w?.x).toBeCloseTo(t.x + 26, 0);
    expect(a?.x).toBe(w?.x);
    expect(a?.y).toBeCloseTo((w?.y ?? 0) + 20, 0);
  }
  for (const inner of [96, 87]) {
    const { t, w, a, d } = await at(inner);
    expect([w, a]).toEqual([null, null]);
    expect(d?.y).toBeCloseTo(t.y, 0);
    expect(d?.end).toBeCloseTo(t.x + inner, 0);
  }
});

test('the disc alone reads the part again at once, with a 44 px target (shared 9.61)', async ({
  page,
}) => {
  const { notes, reads, mend } = await openWithOldNotes(page, 1440);
  await setInner(page, 87);
  const disc = notes.getByRole('button', { name: 'Out of date. Try again' });
  await disc.scrollIntoViewIfNeeded();
  const box = await disc.boundingBox();
  if (box === null) throw new Error('the disc is not drawn');
  expect([box.width, box.height]).toEqual([20, 20]);
  const before = reads();
  mend();
  await page.mouse.click(box.x - 11, box.y - 11);
  await expect(disc).toHaveCount(0);
  expect(reads()).toBe(before + 1);
  await expect(notes.getByRole('status')).toBeFocused();
});

test('the disc sits on the corner of a part with no title row and no position of its own (shared 9.61)', async ({
  page,
}) => {
  const { notes } = await openWithOldNotes(page, 1440);
  await notes.evaluate((part) => {
    const mark = part.querySelector('.gd-ood');
    if (mark === null) throw new Error('Notes has no mark');
    part.className = 'gd-well';
    mark.classList.add('bare');
    part.append(mark);
  });
  const part = await notes.boundingBox();
  const disc = await notes.getByRole('button', { name: 'Out of date. Try again' }).boundingBox();
  if (part === null || disc === null) throw new Error('the part or the disc is not drawn');
  expect(disc.x + disc.width).toBeCloseTo(part.x + part.width + 6, 0);
  expect(disc.y).toBeCloseTo(part.y - 6, 0);
});
