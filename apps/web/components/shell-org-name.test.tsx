// @vitest-environment jsdom
import { type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type * as UiKit from '@gymos/ui';
import type * as SidebarModule from '../../../packages/app/src/features/shell/shell-sidebar';

// The web build aliases react-native to react-native-web and react-native-svg to Tamagui's (next.config.mjs).
vi.mock('react-native', () => vi.importActual('react-native-web'));
vi.mock('react-native-svg', () => vi.importActual('@tamagui/react-native-svg'));
vi.mock('solito/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
  usePathname: () => '/',
}));
type MeQuery = { data?: { userId: string; name: string; orgName?: string }; isError?: boolean };
const me = vi.hoisted((): { current: MeQuery } => ({ current: {} }));
vi.mock('../../../packages/app/src/api', () => ({ useMe: () => me.current }));

/**
 * F7.11: the sidebar's second brand line is the signed-in coach's own gym name from `useMe()`, drawn as
 * both approved mocks draw it (`.brandrow span span` in F6, `.brandrow small` in Today): the caption role
 * in `fg.secondary` under "GymOS". Nothing is drawn while `me` loads or fails, and the row keeps 52 px.
 */
let ui: typeof UiKit;
let side: typeof SidebarModule;
beforeAll(async () => {
  // jsdom has no media queries; the same stand-in as the F6 shell tests.
  window.matchMedia = (query: string) => {
    const mql = {
      media: query,
      matches: false,
      onchange: null,
      addListener: () => undefined,
      removeListener: () => undefined,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      dispatchEvent: () => false,
    };
    return mql;
  };
  ui = await import('@gymos/ui');
  side = await import('../../../packages/app/src/features/shell/shell-sidebar');
}, 60_000);

let unmount: () => void = () => undefined;
afterEach(() => unmount());

// A client render, so Tamagui inserts its atomic CSS and a test can read the rules an element's classes match.
const mountSidebar = (query: MeQuery) => {
  me.current = query;
  const host = document.createElement('div');
  document.body.replaceChildren(host);
  const root = createRoot(host);
  const node: ReactNode = (
    <ui.TamaguiProvider config={ui.tamaguiConfig} defaultTheme="light">
      <side.SideNav activeHref="/" name="Demo coach 1" />
    </ui.TamaguiProvider>
  );
  flushSync(() => root.render(node));
  unmount = () => root.unmount();
  return host;
};
const rulesFor = (el: Element | null | undefined, ...needles: string[]) => {
  const classes = el ? [...el.classList] : [];
  return [...document.styleSheets]
    .flatMap((sheet) => [...sheet.cssRules].map((rule) => rule.cssText))
    .filter(
      (rule) =>
        classes.some((c) => rule.includes(`.${c}`)) && needles.every((n) => rule.includes(n)),
    );
};
const has = (el: Element | null | undefined, ...needles: string[]) =>
  rulesFor(el, ...needles).length > 0;
const byText = (host: Element, text: string) =>
  [...host.querySelectorAll('*')].find((el) => el.textContent === text);
/** The brand row: the smallest element holding the mark and everything beside it. */
const brandRow = (host: Element) =>
  [...host.querySelectorAll('*')].find(
    (el) => el.firstElementChild?.getAttribute('aria-hidden') === 'true' && has(el, 'min-height'),
  );

describe("the sidebar's gym name (F7.11)", () => {
  it('shows the name under "GymOS", in the caption role and fg.secondary, on one truncated line', () => {
    const host = mountSidebar({
      data: { userId: 'coach-1', name: 'Demo coach 1', orgName: 'Demo Gym A' },
    });
    const row = brandRow(host);
    expect(row?.textContent).toBe('GGymOSDemo Gym A');
    expect(has(row, 'min-height: 52px')).toBe(true);

    const block = row?.lastElementChild;
    const [brand, name] = block ? [...block.children] : [];
    expect(block?.children).toHaveLength(2);
    expect(brand?.textContent).toBe('GymOS');
    expect(has(brand, 'line-height: 20px')).toBe(true);
    expect(name?.textContent).toBe('Demo Gym A');
    // The mocks' caption role: 12 px on a 16 px line. In px: a bare number is a multiplier on web.
    expect(has(name, 'font-size: 12px')).toBe(true);
    expect(has(name, 'line-height: 16px')).toBe(true);
    expect(rulesFor(name, 'line-height').every((rule) => /line-height: \d+px/.test(rule))).toBe(
      true,
    );
    expect(has(name, 'var(--fgSecondary)')).toBe(true);
    // One line with an ellipsis, in a block that may shrink inside the 248 px sidebar.
    expect(has(name, 'text-overflow: ellipsis')).toBe(true);
    expect(has(name, 'white-space: nowrap')).toBe(true);
    expect(has(block, 'min-width: 0px')).toBe(true);
    // 20 + 16 px of text sits inside the row's 44 px content box, so the row is 52 px either way.
    expect(rulesFor(block, 'gap')).toEqual([]);
    expect(rulesFor(name, 'margin')).toEqual([]);
  });

  it('draws no second line while me is loading, when it fails, or when the name is empty', () => {
    for (const query of [
      {},
      { isError: true },
      { data: { userId: 'coach-1', name: 'Demo coach 1' } },
      { data: { userId: 'coach-1', name: 'Demo coach 1', orgName: '' } },
    ]) {
      const host = mountSidebar(query);
      const row = brandRow(host);
      expect(row?.textContent).toBe('GGymOS');
      expect(has(row, 'min-height: 52px')).toBe(true);
      expect(byText(host, 'GymOS')).toBeDefined();
      unmount();
    }
  });

  it("shows the name it is given, never the white-label app name or the coach's", () => {
    const host = mountSidebar({
      data: { userId: 'coach-1', name: 'Demo coach 1', orgName: 'Demo Gym B' },
    });
    expect(brandRow(host)?.textContent).toBe('GGymOSDemo Gym B');
  });
});
