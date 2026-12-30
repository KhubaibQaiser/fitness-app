// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type { Today, TodayItem } from '@gymos/contracts';
import type * as UiKit from '@gymos/ui';
import type * as PrefetchModule from '../../../packages/app/src/features/shell/router-prefetch-context';
import type * as LayoutModule from '../../../packages/app/src/features/today-deck/today-deck-layout';
import type * as ScreenModule from '../../../packages/app/src/features/today-deck/today-deck-screen';
import { stubFinishedAccountAnimations } from './account-test-fixtures';

/**
 * Glass Deck Today (PR 8), rendered on the web: the deck, its states (loading, error, bad data, cleared),
 * the action's hand-off and the keys. packages/app's vitest runs in node, with no DOM. Synthetic names only.
 */

// The web build aliases react-native to react-native-web and react-native-svg to Tamagui's (next.config.mjs).
// The window's size is the test's to set: jsdom does not lay out, so React Native Web cannot measure it.
const dims = vi.hoisted(() => ({ width: 390, height: 844, scale: 1, fontScale: 1 }));
vi.mock('react-native', async () => ({
  ...(await vi.importActual<object>('react-native-web')),
  useWindowDimensions: () => dims,
}));
vi.mock('react-native-svg', () => vi.importActual('@tamagui/react-native-svg'));
const push = vi.hoisted(() => vi.fn());
vi.mock('solito/navigation', () => ({
  useRouter: () => ({ push, replace: vi.fn(), back: vi.fn() }),
  usePathname: () => '/',
}));
// Haptics are shared code (a no-op on the web): the deck's calls and their instants are tested here.
const haptic = vi.hoisted(() => vi.fn());
vi.mock('@gymos/platform', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  haptic,
}));
// Each card front draws one trend chart and nothing else does on the phone's front side, so a chart render
// is a front render. Keyed by the client's first weight (80.4 + n for Demo client n).
const chartRenders = vi.hoisted(() => [] as number[]);
vi.mock('@gymos/ui', async (importOriginal) => {
  const actual = await importOriginal<typeof UiKit>();
  const { createElement } = await import('react');
  const Chart = actual.GdWeighInChart;
  return {
    ...actual,
    GdWeighInChart: (props: Parameters<typeof Chart>[0]) => {
      const [first] = props.weighIns;
      if (first !== undefined) chartRenders.push(first.kg);
      return createElement(Chart, props);
    },
  };
});

type Query = {
  data: Today | undefined;
  isError: boolean;
  error: unknown;
  fetchStatus: 'idle' | 'fetching' | 'paused';
  refetch: () => Promise<unknown>;
};
const api = vi.hoisted((): { today: unknown; me: { unitPrefs: { weight: 'kg' | 'lb' } } } => ({
  today: undefined,
  me: { unitPrefs: { weight: 'kg' } },
}));
vi.mock('../../../packages/app/src/api', () => ({
  useToday: () => api.today,
  useMe: () => ({ data: api.me }),
  usePublicConfig: () => ({ data: undefined }),
}));

const query = (data: Today | undefined, over: Partial<Query> = {}): Query => ({
  data,
  isError: false,
  error: null,
  fetchStatus: 'idle',
  refetch: () => Promise.resolve(),
  ...over,
});
const overdue = (n: number, days: number): TodayItem => ({
  clientId: `c${n}`,
  clientName: `Demo client ${n}`,
  lastWeight: null,
  weights: [
    { kg: 80.4 + n, at: '2026-11-08' },
    { kg: 80 + n, at: '2026-11-15' },
    { kg: 79.5 + n, at: '2026-11-22' },
  ],
  notes: [],
  livePlan: null,
  reason: {
    kind: 'CHECKIN_OVERDUE',
    checkInId: `k${n}`,
    scheduledFor: '2026-11-20',
    daysOverdue: days,
  },
  coach: null,
  detail: null,
});
const today = (
  items: TodayItem[],
  week: Today['week'] = { done: 2, total: 8, endsOn: '2026-12-13' },
): Today => ({
  scope: 'mine',
  groups: {
    redFlags: [],
    plansBlocked: [],
    overdue: items,
    dueToday: [],
    drafts: [],
    intakeDrafts: [],
  },
  counts: {
    redFlags: 0,
    plansBlocked: 0,
    overdue: items.length,
    dueToday: 0,
    drafts: 0,
    intakeDrafts: 0,
  },
  nextDueOn: '2026-12-09',
  week,
  activity: [],
});
const THREE = today([overdue(1, 9), overdue(2, 5), overdue(3, 2)]);

const prefetch = vi.hoisted(() => vi.fn<(href: string, o?: unknown) => void>());
let ui: typeof UiKit;
let screen: typeof ScreenModule;
let prefetchContext: typeof PrefetchModule;
let deckLayout: typeof LayoutModule;
let restoreAnimations: (() => void) | undefined;
afterAll(() => restoreAnimations?.());

beforeAll(async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  // jsdom has no media queries; React Native Web still listens with the old addListener.
  window.matchMedia = (media: string) => {
    const mql = {
      media,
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
  vi.stubGlobal('CSS', { escape: (value: string) => value, supports: () => true });
  // jsdom has no Web Animations: every animation ends at once.
  restoreAnimations = stubFinishedAccountAnimations();
  ui = await import('@gymos/ui');
  screen = await import('../../../packages/app/src/features/today-deck/today-deck-screen');
  prefetchContext =
    await import('../../../packages/app/src/features/shell/router-prefetch-context');
  deckLayout = await import('../../../packages/app/src/features/today-deck/today-deck-layout');
}, 60_000);

let unmount: () => void = () => undefined;
afterEach(() => {
  act(() => unmount());
  Object.assign(dims, { width: 390, height: 844 });
  vi.useRealTimers();
  vi.restoreAllMocks();
  push.mockClear();
  prefetch.mockClear();
  api.me = { unitPrefs: { weight: 'kg' } };
});

const mount = () => {
  const host = document.createElement('div');
  document.body.replaceChildren(host);
  const root = createRoot(host);
  act(() => {
    root.render(
      <ui.TamaguiProvider config={ui.tamaguiConfig} defaultTheme="light">
        <prefetchContext.RouterPrefetchContext value={prefetch}>
          <screen.TodayDeckScreen />
        </prefetchContext.RouterPrefetchContext>
      </ui.TamaguiProvider>,
    );
  });
  unmount = () => root.unmount();
  rerender = () =>
    act(() => {
      root.render(
        <ui.TamaguiProvider config={ui.tamaguiConfig} defaultTheme="light">
          <prefetchContext.RouterPrefetchContext value={prefetch}>
            <screen.TodayDeckScreen />
          </prefetchContext.RouterPrefetchContext>
        </ui.TamaguiProvider>,
      );
    });
  return host;
};
let rerender: () => void = () => undefined;
const tick = (ms: number) =>
  act(() => {
    vi.advanceTimersByTime(ms);
  });
const button = (host: HTMLElement, name: string) => {
  const found = [...host.querySelectorAll<HTMLElement>('[role="button"],button')].find((b) =>
    b.textContent.includes(name),
  );
  if (found === undefined) throw new Error(`no button "${name}"`);
  return found;
};

const draft = (n: number): TodayItem => ({
  ...overdue(n, 0),
  reason: {
    kind: 'DRAFT_AWAITING_PUBLISH',
    planId: `p${n}`,
    planVersion: 2,
    madeAt: '2026-12-01T10:00:00.000Z',
  },
});

describe('Glass Deck Today', () => {
  it.each([
    ['kg', '80.5 kg', '81.4 to 80.5 kilograms'],
    ['lb', '177.5 lb', '179.5 to 177.5 pounds'],
  ] as const)('draws the card in the coach unit, %s (O696)', (weight, latest, trend) => {
    vi.useFakeTimers();
    api.me = { unitPrefs: { weight } };
    api.today = query(THREE);
    const host = mount();
    tick(1500);
    const names = [...host.querySelectorAll('[aria-label^="Weight over"]')].map((e) =>
      e.getAttribute('aria-label'),
    );
    expect(names.join(' | ')).toContain(trend);
    expect(host.textContent).toContain(latest);
  });

  // Finding 7 (PR 528, O400): the move into the plan editor, a panel route, finds it ready when the action draws.
  it('prefetches the plan editor when the top card is a draft, before any press', () => {
    vi.useFakeTimers();
    const data = today([]);
    api.today = query({ ...data, groups: { ...data.groups, drafts: [draft(1)] } });
    mount();
    tick(1000);
    expect(prefetch.mock.calls.map((c) => c[0])).toEqual(['/clients/c1/plan']);
    expect(push).not.toHaveBeenCalled();
  });

  it("prefetches the first client's check-in, so its button opens it without the server (B27)", () => {
    vi.useFakeTimers();
    api.today = query(THREE);
    mount();
    tick(1000);
    expect(prefetch.mock.calls.map((c) => c[0])).toEqual(['/clients/c1/check-in']);
  });

  it('draws no navigation of its own: the shell mounts the one navigation above the screens', () => {
    vi.useFakeTimers();
    api.today = query(THREE);
    const host = mount();
    tick(1000);
    expect(host.querySelector('[role="navigation"][aria-label="Main"]')).toBeNull();
  });

  it('deals the queue: the first client on top, its action under the stack', () => {
    vi.useFakeTimers();
    api.today = query(THREE);
    const host = mount();
    tick(1000);
    expect(host.textContent).toContain('Demo client 1');
    expect(host.textContent).toContain('Check-in overdue');
    expect(host.textContent).toContain('Start check-in');
    expect(
      host.querySelector('[aria-label="Demo client 2. Check-in overdue, waiting 5 days"]'),
    ).not.toBeNull();
  });

  it('the primary opens the check-in with the check-ins after it, never a sheet (O214)', () => {
    vi.useFakeTimers();
    api.today = query(THREE);
    const host = mount();
    tick(1000);
    act(() => button(host, 'Start check-in').click());
    expect(push).toHaveBeenCalledWith('/clients/c1/check-in?from=today&next=c2,c3', {
      transitionTypes: ['nav-peer'],
    });
  });

  it('Right arrow takes the action; a modified key such as Cmd+K is left alone', () => {
    vi.useFakeTimers();
    api.today = query(THREE);
    mount();
    tick(1000);
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', metaKey: true }));
    });
    expect(push).not.toHaveBeenCalled();
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
    });
    expect(push).toHaveBeenCalledTimes(1);
  });

  it('bad data shows the designed error, not a crash (issue 328)', () => {
    vi.useFakeTimers();
    const logged = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    api.today = query(today([overdue(1, 9)], { done: 9, total: 8, endsOn: '2026-12-13' }));
    const host = mount();
    tick(1000);
    expect(host.textContent).toContain("Can't load today");
    expect(host.textContent).toContain('GymOS is having trouble');
    expect(logged).toHaveBeenCalledWith(
      '[today] GET /v1/today did not match the deck',
      expect.anything(),
    );
  });

  it('a lost connection with nothing to show says so and offers a retry', () => {
    vi.useFakeTimers();
    const refetch = vi.fn(() => Promise.resolve());
    api.today = query(undefined, {
      isError: true,
      error: new TypeError('Failed to fetch'),
      refetch,
    });
    const host = mount();
    tick(1000);
    expect(host.textContent).toContain('Check your connection, then try again.');
    act(() => button(host, 'Try again').click());
    expect(refetch).toHaveBeenCalled();
  });

  it('waits without an error, then times out at 10 s (no endless spinner)', () => {
    vi.useFakeTimers();
    api.today = query(undefined, { fetchStatus: 'fetching' });
    const host = mount();
    tick(1000);
    expect(host.textContent).not.toContain("Can't load today");
    tick(10_000);
    expect(host.textContent).toContain("Can't load today");
  });

  it('a cleared day drops the filters and the queue, on the phone and on desktop', () => {
    vi.useFakeTimers();
    for (const width of [390, 1440]) {
      dims.width = width;
      try {
        api.today = query(today([], { done: 8, total: 8, endsOn: '2026-12-13' }));
        const host = mount();
        tick(1000);
        expect(host.textContent).toContain('Today is clear.');
        expect(host.textContent).not.toContain('Overdue');
        expect(host.querySelector('[aria-label="Today\'s clients, in order"]')).toBeNull();
      } finally {
        dims.width = 390;
      }
    }
  });

  it('a cleared day shows the hero: the line, the next check-in and Open Clients', () => {
    vi.useFakeTimers();
    api.today = query(today([], { done: 8, total: 8, endsOn: '2026-12-13' }));
    const host = mount();
    tick(1000);
    expect(host.textContent).toContain('Today is clear.');
    expect(host.textContent).toContain('Next check-in 9 Dec.');
    act(() => button(host, 'Open Clients').click());
    expect(push).toHaveBeenCalledWith('/clients', { transitionTypes: ['nav-peer'] });
  });

  it('Skip names what it does and its key (3.10)', () => {
    vi.useFakeTimers();
    api.today = query(THREE);
    const host = mount();
    tick(1000);
    const skip = host.querySelector(
      '[aria-label="Skip: send this client to the back of the queue"]',
    );
    expect(skip?.getAttribute('aria-keyshortcuts')).toBe('ArrowUp');
  });

  it.each([
    ['the window scrolls', 720, 450, 2],
    ['one client is left', 390, 844, 1],
  ])('Skip names no key while the key does not skip: %s', (_, width, height, clients) => {
    vi.useFakeTimers();
    Object.assign(dims, { width, height });
    api.today = query(today([71, 72].slice(0, clients).map((n) => overdue(n, 80 - n))));
    const host = mount();
    tick(1000);
    const skip = host.querySelector(
      '[aria-label="Skip: send this client to the back of the queue"]',
    );
    expect(skip).not.toBeNull();
    expect(skip?.hasAttribute('aria-keyshortcuts')).toBe(false);
  });

  it('a skip redraws only the card fronts that change: none behind, each changed one once', () => {
    vi.useFakeTimers();
    // Ids of their own: the deck remembers a skip by client id beyond this test.
    api.today = query(today([11, 12, 13, 14, 15, 16].map((n) => overdue(n, 20 - n))));
    mount();
    tick(1000);
    chartRenders.length = 0;
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp' }));
    });
    tick(1500);
    const rendersOf = (n: number) => chartRenders.filter((kg) => kg === 80.4 + n).length;
    // Client 11 leaves the top and client 12 comes up: each front redraws once for its new state.
    expect(rendersOf(11)).toBeLessThanOrEqual(1);
    expect(rendersOf(12)).toBe(1);
    // Clients 13 and 14 only move one place up the stack: their fronts must not redraw.
    expect(rendersOf(13)).toBe(0);
    expect(rendersOf(14)).toBe(0);
    // Client 15 joins the stack: drawn once.
    expect(rendersOf(15)).toBe(1);
  });

  // A skip throws the card and deals a clean one at the back, as the prototype's `fling()` and `renderStack`.
  const cardsOf = (host: HTMLElement, n: number) =>
    host.querySelectorAll(`[aria-label$="for Demo client ${n}"]`).length;
  // A face the throw has started: placed by `placeFace` and fading to 0.
  const thrown = (host: HTMLElement) =>
    [...host.querySelectorAll<HTMLElement>('[data-x]')].filter((f) => f.style.opacity === '0')
      .length;
  const leftovers = (host: HTMLElement) => ({
    moved: [...host.querySelectorAll<HTMLElement>('[data-x]')].filter(
      (f) => f.style.transform !== '' || f.style.willChange !== '' || f.style.opacity === '0',
    ).length,
    stamps: [...host.querySelectorAll<HTMLElement>('[aria-hidden="true"]')].filter(
      (s) => s.textContent === 'Skip' && s.style.opacity !== '' && s.style.opacity !== '0',
    ).length,
  });

  it('a skip by key throws the card even when it stays in the top four, and leaves nothing behind', () => {
    vi.useFakeTimers();
    api.today = query(today([41, 42, 43].map((n) => overdue(n, 50 - n))));
    const host = mount();
    tick(1000);
    expect(cardsOf(host, 41)).toBe(1);
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp' }));
    });
    // The thrown card is still leaving while a fresh one waits at the back.
    expect(cardsOf(host, 41)).toBe(2);
    expect(thrown(host)).toBe(1);
    tick(1500);
    expect(cardsOf(host, 41)).toBe(1);
    expect(leftovers(host)).toEqual({ moved: 0, stamps: 0 });
  });

  it('a skip by drag leaves no transform or Skip stamp on the card that goes to the back', () => {
    vi.useFakeTimers();
    api.today = query(today([44, 45, 46].map((n) => overdue(n, 50 - n))));
    const host = mount();
    tick(1000);
    const turnButton = host.querySelector<HTMLElement>(
      '[aria-label$="for Demo client 44"]:not([disabled])',
    );
    // The front side's words, inside the top card and outside any button.
    const grip = turnButton?.parentElement?.parentElement;
    if (!grip) throw new Error('no top card to drag');
    const fire = (type: string, y: number) =>
      act(() => {
        grip.dispatchEvent(
          new MouseEvent(type, { bubbles: true, button: 0, clientX: 200, clientY: y }),
        );
      });
    fire('pointerdown', 400);
    for (const y of [380, 330, 280, 230, 180]) fire('pointermove', y);
    fire('pointerup', 180);
    expect(cardsOf(host, 44)).toBe(2);
    expect(thrown(host)).toBe(1);
    tick(1500);
    expect(cardsOf(host, 44)).toBe(1);
    expect(leftovers(host)).toEqual({ moved: 0, stamps: 0 });
  });

  const onTop = (host: HTMLElement, n: number) =>
    host.querySelector(`[aria-label$="for Demo client ${n}"]:not([disabled])`) !== null;
  const press = (key: string) => {
    act(() => void window.dispatchEvent(new KeyboardEvent('keydown', { key })));
  };

  it('a window that scrolls scrolls with Up and Down, and only Skip skips (#700)', () => {
    vi.useFakeTimers();
    Object.assign(dims, { width: 720, height: 450 });
    api.today = query(today([61, 62, 63].map((n) => overdue(n, 70 - n))));
    const host = mount();
    tick(1000);
    const scroller = host.querySelector('[data-gd-scroll]');
    for (const [key, top] of [
      ['ArrowDown', 40],
      ['ArrowDown', 80],
      ['ArrowUp', 40],
    ] as const) {
      press(key);
      tick(1500);
      expect(scroller?.scrollTop).toBe(top);
      expect(onTop(host, 61)).toBe(true);
    }
    act(() =>
      host
        .querySelector<HTMLElement>(
          '[aria-label="Skip: send this client to the back of the queue"]',
        )
        ?.click(),
    );
    tick(1500);
    expect(onTop(host, 62)).toBe(true);
  });

  it.each([
    ['straight up', 0],
    ['sideways first, then up', 40],
  ])('a mouse drag %s never skips in a window that scrolls (#700)', (_, side) => {
    vi.useFakeTimers();
    Object.assign(dims, { width: 720, height: 450 });
    api.today = query(today([64, 65, 66].map((n) => overdue(n, 70 - n))));
    const host = mount();
    tick(1000);
    const grip = host.querySelector('[aria-label$="for Demo client 64"]:not([disabled])')
      ?.parentElement?.parentElement;
    const scroller = host.querySelector('[data-gd-scroll]');
    if (!grip || !scroller) throw new Error('no top card or scroller');
    const fire = (type: string, x: number, y: number) =>
      act(() => {
        grip.dispatchEvent(
          new MouseEvent(type, { bubbles: true, button: 0, clientX: x, clientY: y }),
        );
      });
    fire('pointerdown', 200, 400);
    if (side > 0) fire('pointermove', 200 + side, 400);
    for (const y of [380, 330, 280, 230]) fire('pointermove', 200 + side, y);
    expect(leftovers(host).stamps).toBe(0);
    fire('pointerup', 200 + side, 230);
    expect(scroller.scrollTop).toBe(side > 0 ? 0 : 170);
    tick(1500);
    expect(onTop(host, 64)).toBe(true);
    expect(leftovers(host)).toEqual({ moved: 0, stamps: 0 });
  });

  it('a card thrown out of the top four is thrown, and a step back within the throw brings it back visible', () => {
    vi.useFakeTimers();
    api.today = query(today([51, 52, 53, 54, 55].map((n) => overdue(n, 60 - n))));
    const host = mount();
    tick(1000);
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp' }));
    });
    expect(thrown(host)).toBe(1);
    tick(100);
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown' }));
    });
    // Mid-throw: the thrown card still leaving, a fresh one on top.
    expect(cardsOf(host, 51)).toBe(2);
    tick(1500);
    expect(cardsOf(host, 51)).toBe(1);
    expect(host.querySelector('[aria-label$="for Demo client 51"]:not([disabled])')).not.toBeNull();
    expect(leftovers(host)).toEqual({ moved: 0, stamps: 0 });
  });

  it('haptics (shared 10.7): "success" as the done stamp lands, one light tap as the ring settles in the hero', () => {
    vi.useFakeTimers();
    haptic.mockClear();
    const three = [overdue(21, 9), overdue(22, 5), overdue(23, 2)];
    api.today = query(today(three));
    const host = mount();
    tick(1000);
    const stamped = () =>
      host.querySelector('path[d="M5 12.500l4.500 4.500L19 7.500"][stroke-dashoffset="0"]') !==
      null;

    // Client 21 is done: the moment starts 200 ms after the answer (MOMENT.afterReturnMs).
    api.today = query(today(three.slice(1), { done: 3, total: 8, endsOn: '2026-12-13' }));
    rerender();
    tick(199);
    expect(haptic).not.toHaveBeenCalled();
    expect(stamped()).toBe(false);
    tick(1);
    // The stamp's instant is 0 ms of the moment (doc gap: 5.7 gives the stamp no landing instant).
    expect(haptic.mock.calls).toEqual([['success']]);
    expect(stamped()).toBe(true);
    tick(1000);
    expect(haptic.mock.calls).toEqual([['success']]);

    // The other two leave in one answer: the top one's done moment, then the ring flies into the hero.
    api.today = query(today([], { done: 5, total: 8, endsOn: '2026-12-13' }));
    rerender();
    let clearAt = -1;
    let dropAt = -1;
    for (let ms = 0; ms <= 4000 && (clearAt < 0 || dropAt < 0); ms += 10) {
      tick(10);
      const drops = haptic.mock.calls.filter(([e]) => e === 'drop').length;
      if (dropAt < 0 && drops > 0) dropAt = ms;
      const live = host.querySelector('[aria-live="polite"]')?.textContent ?? '';
      if (clearAt < 0 && live.includes('Today is clear.')) clearAt = ms;
    }
    // One light tap as the ring settles: it waits 460 ms after the day clears (MOMENT.heroWaitMs), then
    // flies; jsdom ends the flight at once, so it lands 460 ms after the clear. None for the quiet done.
    expect(clearAt).toBeGreaterThanOrEqual(0);
    expect(dropAt - clearAt).toBe(460);
    expect(haptic.mock.calls).toEqual([['success'], ['success'], ['drop']]);
  });

  it('no haptic for a skip, a turn or a filter change (shared 10.7)', () => {
    vi.useFakeTimers();
    haptic.mockClear();
    api.today = query(today([31, 32, 33].map((n) => overdue(n, 40 - n))));
    const host = mount();
    tick(1000);
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp' }));
    });
    tick(1000);
    act(() =>
      host
        .querySelector<HTMLElement>('[aria-label^="Turn the card over"]:not([disabled])')
        ?.click(),
    );
    tick(1000);
    act(() => button(host, 'Drafts').click());
    tick(1000);
    expect(haptic).not.toHaveBeenCalled();
    // The deck keeps its filter beyond this test; put it back for the tests after.
    act(() => button(host, 'All').click());
    tick(1000);
  });

  it('the hidden back does not take the shown front turn button presses', () => {
    vi.useFakeTimers();
    api.today = query(THREE);
    const host = mount();
    tick(1000);
    const turn = host.querySelector<HTMLElement>(
      '[aria-label^="Turn the card over"]:not([disabled])',
    );
    // The front side holding the button, then the back laid over it as its next sibling.
    const front = turn?.parentElement?.parentElement?.parentElement;
    const back = front?.nextElementSibling;
    if (!front || !(back instanceof HTMLElement)) throw new Error('no card sides');
    expect(back.getAttribute('aria-hidden')).toBe('true');
    expect(getComputedStyle(back).pointerEvents).toBe('none');
    expect(getComputedStyle(front).pointerEvents).not.toBe('none');
  });

  it('desktop: the detail pane fades out, then shows the next client (5.4, 120 ms out and in)', () => {
    vi.useFakeTimers();
    dims.width = 1440;
    dims.height = 900;
    try {
      api.today = query(THREE);
      const host = mount();
      tick(1000);
      const detail = () => host.querySelector('[aria-label="Client detail"]')?.textContent ?? '';
      expect(detail()).toContain('81.0');
      act(() => {
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp' }));
      });
      expect(detail()).toContain('81.0');
      tick(200);
      expect(detail()).toContain('82.0');
      expect(detail()).not.toContain('81.0');
    } finally {
      dims.width = 390;
      dims.height = 844;
    }
  });

  it('every client who leaves in one answer is done, and the day clears into the hero', () => {
    vi.useFakeTimers();
    api.today = query(THREE);
    const host = mount();
    tick(1000);
    api.today = query(today([], { done: 5, total: 8, endsOn: '2026-12-13' }));
    rerender();
    // The done moment (700 ms), the wait before the ring flies (460 ms), the flight and the landing.
    for (let i = 0; i < 6; i++) tick(500);
    for (const n of [1, 2, 3])
      expect(host.querySelector(`[aria-label="Demo client ${n}. Done"]`)).toBeNull();
    expect(host.textContent).toContain('Today is clear.');
    expect(host.textContent).toContain('of 8 this week');
  });

  it('desktop: the queue as a list with the client up selected, and their detail beside the stack', () => {
    vi.useFakeTimers();
    dims.width = 1440;
    dims.height = 900;
    try {
      api.today = query(THREE);
      const host = mount();
      tick(1000);
      expect(host.querySelector('[aria-label="Today\'s clients, in order"]')).not.toBeNull();
      expect(host.querySelector('[aria-label="Client detail"]')?.textContent).toContain(
        'Earlier weigh-ins',
      );
      expect(host.textContent).toContain('check-ins done this week');
    } finally {
      dims.width = 390;
      dims.height = 844;
    }
  });

  // PR 8 pass 10. O235: the waiting deck is three cards, placed as the loaded ones. O236: no week ring while
  // loading. jsdom lays nothing out, so places are the styles the loaded stack is given, not measured boxes.
  describe('while loading (PR 8 pass 10)', () => {
    const loading = () => query(undefined, { fetchStatus: 'fetching' });
    const card = (host: HTMLElement, d: number) => {
      const el = host.querySelector<HTMLElement>(`[data-testid="today-skeleton-card-${d}"]`);
      if (el === null) throw new Error(`no skeleton card ${d}`);
      return getComputedStyle(el);
    };
    const titleRow = (host: HTMLElement) => {
      // The heading sits in the title-and-date block (O254), inside the title cell, inside the header row.
      const row =
        host.querySelector('[role="heading"]')?.parentElement?.parentElement?.parentElement;
      if (!row) throw new Error('no header row');
      return row;
    };
    const ringIn = (el: Element) =>
      el.querySelector('[role="img"][aria-label$="check-ins done this week"]');

    it('O235 is the phone layout only: the desktop waiting deck stays one card', () => {
      vi.useFakeTimers();
      dims.width = 1440;
      dims.height = 900;
      try {
        api.today = loading();
        const host = mount();
        tick(200);
        expect(host.querySelector('[data-testid="today-skeleton-card-0"]')).not.toBeNull();
        expect(host.querySelector('[data-testid="today-skeleton-card-1"]')).toBeNull();
        expect(host.querySelector('[data-testid="today-skeleton-card-2"]')).toBeNull();
      } finally {
        dims.width = 390;
        dims.height = 844;
      }
    });

    it('O235: three skeleton cards, the two behind placed as the loaded cards at depth 1 and 2', () => {
      vi.useFakeTimers();
      api.today = loading();
      const host = mount();
      tick(200);
      const front = card(host, 0);
      expect([front.position, front.top, front.bottom, front.left, front.right]).toEqual([
        'absolute',
        '0px',
        '0px',
        '0px',
        '0px',
      ]);
      expect(front.transform).toBe('');
      for (const d of [1, 2]) {
        const back = card(host, d);
        expect([back.position, back.top, back.bottom, back.left, back.right]).toEqual([
          'absolute',
          '0px',
          '0px',
          '0px',
          '0px',
        ]);
        expect(back.transform).toBe(deckLayout.depthTransform(d));
        expect(back.transformOrigin).toBe('50% 0%');
      }
    });

    it('O236: no ring and no week text while loading; both after an answer with a week', () => {
      vi.useFakeTimers();
      api.today = loading();
      const host = mount();
      tick(200);
      expect(ringIn(titleRow(host))).toBeNull();
      expect(titleRow(host).textContent).not.toContain('this week');
      const title = host.querySelector('[role="heading"]')?.parentElement?.parentElement;
      if (!title) throw new Error('no title cell');
      expect(getComputedStyle(title).minHeight).toBe('56px');
      api.today = query(THREE);
      rerender();
      tick(1000);
      expect(ringIn(titleRow(host))).not.toBeNull();
      expect(titleRow(host).textContent).toContain('this week');
      // The row keeps the title's 56 in both states (the week group is 56 too).
      expect(getComputedStyle(title).minHeight).toBe('56px');
    });

    it('O236: an answer with no week never shows the ring', () => {
      vi.useFakeTimers();
      api.today = loading();
      const host = mount();
      tick(200);
      api.today = query(today([overdue(1, 9)], null));
      rerender();
      tick(1000);
      expect(ringIn(titleRow(host))).toBeNull();
      expect(titleRow(host).textContent).not.toContain('this week');
    });
  });
});
