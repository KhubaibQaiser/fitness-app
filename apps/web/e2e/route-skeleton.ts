import { expect, type Page } from '@playwright/test';

/** Every box the waiting screen and the loaded one both draw is marked `<screen>-block-<name>` (test id). */
const BLOCKS = '[data-testid*="-block-"]';

export type Box = { x: number; y: number; w: number; h: number };

/** The boxes of every marked block on the page, by test id, in CSS px. */
export const blockBoxes = (page: Page): Promise<Record<string, Box>> =>
  page.evaluate((selector) => {
    const found: Record<string, Box> = {};
    for (const el of document.querySelectorAll(selector)) {
      const id = el.getAttribute('data-testid');
      if (id === null) continue;
      const r = el.getBoundingClientRect();
      found[id] = { x: r.x, y: r.y, w: r.width, h: r.height };
    }
    return found;
  }, BLOCKS);

/**
 * Whether the route's fallback (`RouteFallback`, ADR-0028 W6) is on the page and shown: `null` when there is
 * none (a return visit), `false` during its 150 ms delay, `true` after it.
 */
export const routeFallbackShown = (page: Page): Promise<boolean | null> =>
  page.evaluate(() => {
    const el = document.querySelector('.route-fallback');
    return el === null ? null : getComputedStyle(el).visibility === 'visible';
  });

/** Fails when a block the skeleton drew is missing from the loaded screen or moved or resized by more than `tolerance` px. */
export const expectBlocksStill = (
  skeleton: Record<string, Box>,
  loaded: Record<string, Box>,
  tolerance = 1,
) => {
  expect(Object.keys(skeleton).length, 'the skeleton drew no marked blocks').toBeGreaterThan(0);
  for (const [id, was] of Object.entries(skeleton)) {
    const now = loaded[id];
    expect(now, `block ${id} is in the skeleton but not on the loaded screen`).toBeDefined();
    for (const key of ['x', 'y', 'w', 'h'] as const)
      expect(
        Math.abs((now as Box)[key] - was[key]),
        `block ${id}: ${key} was ${was[key]}, is ${(now as Box)[key]}`,
      ).toBeLessThanOrEqual(tolerance);
  }
};

/**
 * Starts counting layout shifts on the page (every entry, with or without recent input: the tap that starts a
 * navigation would otherwise excuse the shifts right after it). Returns a reader of the sum so far and of what
 * moved, so a failure names the element.
 */
export const watchLayoutShift = async (
  page: Page,
): Promise<() => Promise<{ value: number; moved: string[] }>> => {
  await page.evaluate(() => {
    type Source = {
      node: Node | null;
      previousRect: DOMRectReadOnly;
      currentRect: DOMRectReadOnly;
    };
    const w = window as unknown as { __shift: { value: number; moved: string[] } };
    w.__shift = { value: 0, moved: [] };
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        const e = entry as unknown as { value: number; sources: Source[] };
        w.__shift.value += e.value;
        for (const s of e.sources) {
          const el = s.node instanceof Element ? s.node : s.node?.parentElement;
          const name =
            el?.getAttribute('data-testid') ??
            `${el?.tagName.toLowerCase()}.${el?.className.toString().slice(0, 40)}`;
          w.__shift.moved.push(
            `${name} y ${s.previousRect.y.toFixed(1)}>${s.currentRect.y.toFixed(1)} h ${s.previousRect.height.toFixed(1)}>${s.currentRect.height.toFixed(1)} x ${s.previousRect.x.toFixed(1)}>${s.currentRect.x.toFixed(1)}`,
          );
        }
      }
    }).observe({ type: 'layout-shift', buffered: false });
  });
  return () =>
    page.evaluate(
      () => (window as unknown as { __shift: { value: number; moved: string[] } }).__shift,
    );
};
