// @vitest-environment jsdom
import { act, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type { Today, TodayItem } from '@gymos/contracts';
import type * as UiKit from '@gymos/ui';
import type * as HomeModule from '../../../packages/app/src/features/home';

/**
 * S02 Today, fix round 1, rendered (packages/app's vitest runs in node, with no DOM): the scope switch,
 * the offline states, the roving list, the lead hand-off (state first, the grow after) and O152.
 * Synthetic names only.
 */

// The web build aliases react-native to react-native-web and react-native-svg to Tamagui's (next.config.mjs).
vi.mock('react-native', () => vi.importActual('react-native-web'));
vi.mock('react-native-svg', () => vi.importActual('@tamagui/react-native-svg'));
vi.mock('react-native-ui-datepicker', () => ({
  default: () => null,
  useDefaultStyles: () => ({}),
}));
const push = vi.hoisted(() => vi.fn());
vi.mock('solito/navigation', () => ({
  useRouter: () => ({ push, replace: vi.fn(), back: vi.fn() }),
  usePathname: () => '/',
}));
// The shell is F6's; Today only needs its three slots here, in the shell's order.
vi.mock('../../../packages/app/src/features/shell/app-screen/app-screen', async () => {
  const { createElement } = await import('react');
  return {
    AppScreen: (props: {
      children: ReactNode;
      pinnedHeader?: ReactNode;
      beforePinned?: ReactNode;
      paddingTop?: unknown;
    }) =>
      createElement(
        'div',
        { 'data-padding-top': String(props.paddingTop) },
        createElement('div', { 'data-slot': 'before' }, props.beforePinned),
        createElement('div', { 'data-slot': 'pinned' }, props.pinnedHeader),
        createElement('div', { 'data-slot': 'page' }, props.children),
      ),
  };
});

type Query = {
  data: Today | undefined;
  isError: boolean;
  error: unknown;
  fetchStatus: 'idle' | 'fetching' | 'paused';
  dataUpdatedAt: number;
  refetch: () => Promise<unknown>;
};
const api = vi.hoisted(() => {
  const state: { me: { userId: string; roles: string[] }; today: Record<string, unknown> } = {
    me: { userId: 'coach-a', roles: ['COACH'] },
    today: {},
  };
  return { ...state, roster: { isError: false, error: null, fetchStatus: 'idle' } };
});
const rosterOptions = vi.hoisted(() => vi.fn((_options?: unknown) => ({ queryKey: ['roster'] })));
vi.mock('../../../packages/app/src/api', () => ({
  useMe: () => ({ data: api.me }),
  usePublicConfig: () => ({ data: undefined }),
  useToday: (scope?: string) => api.today[scope ?? 'default'],
  rosterQueryOptions: rosterOptions,
}));
vi.mock('@tanstack/react-query', async (original) => ({
  ...(await original<object>()),
  useInfiniteQuery: () => api.roster,
}));
const query = (data: Today | undefined, over: Partial<Query> = {}): Query => ({
  data,
  isError: false,
  error: null,
  fetchStatus: 'idle',
  dataUpdatedAt: data ? Date.parse('2026-12-03T09:41:00Z') : 0,
  refetch: () => Promise.resolve(),
  ...over,
});
const overdue = (n: number, days: number): TodayItem => ({
  clientId: `c${n}`,
  clientName: `Demo client ${n}`,
  lastWeight: null,
  weights: [],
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
const today = (items: TodayItem[], scope: Today['scope'] = 'mine'): Today => ({
  scope,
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
  nextDueOn: null,
  week: null,
  activity: [],
});
const THREE = today([overdue(1, 9), overdue(2, 5), overdue(3, 2)]);

let ui: typeof UiKit;
let home: typeof HomeModule;
beforeAll(async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  // jsdom has no media queries; the same stand-in as the F6 shell and F5e kit tests.
  // React Native Web still listens with the old addListener.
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
  // jsdom has no CSS.escape, which React calls to name a view transition when a row is removed.
  vi.stubGlobal('CSS', { escape: (value: string) => value });
  ui = await import('@gymos/ui');
  home = await import('../../../packages/app/src/features/home');
}, 60_000);

let unmount: () => void = () => undefined;
afterEach(() => {
  act(() => unmount());
  vi.useRealTimers();
});

/** Mounts Today; `again` re-renders it after the mocked queries change. */
const mount = () => {
  const host = document.createElement('div');
  document.body.replaceChildren(host);
  const root = createRoot(host);
  const again = () =>
    act(() => {
      root.render(
        <ui.TamaguiProvider config={ui.tamaguiConfig} defaultTheme="light">
          <home.HomeScreen />
        </ui.TamaguiProvider>,
      );
    });
  again();
  unmount = () => root.unmount();
  return { host, again };
};
const tick = (ms: number) =>
  act(() => {
    vi.advanceTimersByTime(ms);
  });
const signIn = (userId: string, roles: string[]) => {
  api.me = { userId, roles };
};
const status = (host: Element) => host.querySelector('[role="status"][aria-live]')?.textContent;
const rowLink = (n: number) =>
  document.querySelector<HTMLElement>(`[id="today-row-overdue-c${n}"] [role="link"]`);
const switchOf = (host: Element) => host.querySelector('[aria-label="Clients shown"]');

describe('Today (S02), fix round 1', () => {
  // Review blocker 1. At 6a45c90 the switch was hidden while the other scope loaded (focus fell to the
  // body), and the emptied list announced "Demo client 1 done."
  it('a scope switch keeps the switch and its focus, and announces nothing', () => {
    signIn('admin-b1', ['ORG_ADMIN']);
    api.today = { default: query(THREE), all: query(undefined, { fetchStatus: 'fetching' }) };
    const m = mount();
    const all = [...(switchOf(m.host)?.querySelectorAll<HTMLElement>('[role="radio"]') ?? [])].at(
      -1,
    );
    expect(all?.textContent).toBe('All coaches');
    all?.focus();
    act(() => home.setScopeChoice('admin-b1', 'all'));
    expect(switchOf(m.host)?.contains(document.activeElement)).toBe(true);
    expect(document.activeElement?.textContent).toBe('All coaches');
    expect(status(m.host) ?? '').toBe('');
    // The other scope arrives, with other coaches' rows only.
    api.today = { ...api.today, all: query(today([overdue(7, 3)], 'all')) };
    m.again();
    expect(rowLink(7)).not.toBeNull();
    expect(status(m.host)).toBe('');
    expect(switchOf(m.host)?.contains(document.activeElement)).toBe(true);
  });

  // Review blocker 2. At 6a45c90 only `isError` was read, so a paused fetch showed no banner, and an
  // uncached visit sat on skeletons.
  it('offline on web (a paused fetch): the banner over the cached queue, with Try again', () => {
    signIn('coach-b2', ['COACH']);
    const refetch = vi.fn(() => Promise.resolve());
    api.today = { default: query(THREE, { fetchStatus: 'paused', refetch }) };
    const m = mount();
    expect(m.host.textContent).toContain("You're offline");
    expect(m.host.textContent).toMatch(
      /Showing Today as of .+\. It updates when you're back online\./,
    );
    expect(rowLink(1)).not.toBeNull();
    const retry = [...m.host.querySelectorAll<HTMLElement>('[role="button"]')].find(
      (el) => el.textContent === 'Try again',
    );
    expect(retry).toBeDefined();
    act(() => retry?.click());
    expect(refetch).toHaveBeenCalled();
  });

  it('offline with nothing cached: the error state, not skeletons', () => {
    signIn('coach-b2b', ['COACH']);
    api.today = { default: query(undefined, { fetchStatus: 'paused' }) };
    const m = mount();
    expect(m.host.textContent).toContain("Couldn't load Today");
    expect(m.host.querySelector('[aria-busy="true"]')).toBeNull();
  });

  // Review blocker 3. At 6a45c90 every row's name was a Tab stop (QueueRow's default tabIndex 0).
  it('the queue is a roving list: one Tab stop, which follows focus', () => {
    signIn('coach-b3', ['COACH']);
    api.today = { default: query(THREE) };
    mount();
    const stops = () => [1, 2, 3].filter((n) => rowLink(n)?.getAttribute('tabindex') === '0');
    expect(stops()).toEqual([1]);
    act(() => rowLink(3)?.focus());
    expect(stops()).toEqual([3]);
    // Tab from the name reaches only that row's own action: no other row's control is a Tab stop.
    const others = [
      ...document.querySelectorAll('[id^="today-row-"]:not([id$="-c3"]) [tabindex="0"]'),
    ];
    expect(others).toEqual([]);
  });

  // Step 6. At 6a45c90 the leaving row was removed by one timer and the new lead grew at once.
  it('the lead done: the state commits at once, the row leaves in place, then the new lead grows', () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    signIn('coach-b6', ['COACH']);
    api.today = { default: query(THREE) };
    const m = mount();
    const action = (n: number) =>
      m.host.querySelector(`[aria-label="Start check‑in, Demo client ${n}"]`);
    expect(action(1)).not.toBeNull();
    expect(action(2)).toBeNull();
    const oldLead = rowLink(1);

    api.today = { default: query(today([overdue(2, 5), overdue(3, 2)])) };
    m.again();
    // Fix round 2, review blocker 1: the done row is the same element, never removed and drawn again.
    // At e98a9a0 the hand-off came from an effect, a commit late, so this was a new node.
    expect(rowLink(1)).toBe(oldLead);
    // At once: the status, focus on the new lead's name, the count.
    expect(status(m.host)).toBe('Demo client 1 done. Next: Demo client 2.');
    expect(document.activeElement).toBe(rowLink(2));
    expect(m.host.querySelector('[role="list"]')?.getAttribute('aria-label')).toBe(
      'Overdue, 2 clients',
    );
    // The old lead is still drawn, leaving, at the top; the new lead has not grown yet.
    expect(rowLink(1)?.closest('.gymos-row-leaving')).not.toBeNull();
    expect(action(2)).toBeNull();

    // The exit (`fast`, 140 ms) ends: the row is removed, and the rows close up (`base`, 220 ms).
    tick(140);
    expect(rowLink(1)).toBeNull();
    expect(action(2)).toBeNull();
    tick(220);
    expect(action(2)).not.toBeNull();
  });

  it('an update mid-sequence jumps to the final state', () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    signIn('coach-b6b', ['COACH']);
    api.today = { default: query(THREE) };
    const m = mount();
    api.today = { default: query(today([overdue(2, 5), overdue(3, 2)])) };
    m.again();
    tick(50);
    // A new row arrives before the exit has ended.
    api.today = { default: query(today([overdue(2, 5), overdue(3, 2), overdue(4, 1)])) };
    m.again();
    expect(rowLink(1)).toBeNull();
    expect(m.host.querySelector('[aria-label="Start check‑in, Demo client 2"]')).not.toBeNull();
  });

  // Fix round 2. Each of these fails at e98a9a0, by reading (the reason is on each).
  describe('fix round 2', () => {
    const slot = (host: Element, name: string) => host.querySelector(`[data-slot="${name}"]`);
    const chipsIn = (el: Element | null | undefined) =>
      el?.querySelector('[aria-label="Filter the queue"]') ?? null;

    // e98a9a0 passed no `beforePinned`: the switch and the top line were in the page.
    it('phones: the switch, the banner and the top line scroll above the pinned chips', () => {
      signIn('admin-r2a', ['ORG_ADMIN']);
      api.today = { default: query(THREE, { fetchStatus: 'paused' }) };
      const m = mount();
      const before = slot(m.host, 'before');
      expect(before?.querySelector('[aria-label="Clients shown"]')).not.toBeNull();
      expect(before?.textContent).toContain("You're offline");
      expect(before?.textContent).toContain('check‑ins overdue');
      expect(chipsIn(before)).toBeNull();
      expect(chipsIn(slot(m.host, 'pinned'))).not.toBeNull();
      // Under the chips, the strip's 12 px + 12 = the mock's 24. From 744 px the slots take no room (PR #270),
      // so the page brings the mock's 24 under the bar itself (ca01dc3 passed 0 there, for the old slot padding).
      expect(m.host.querySelector('[data-padding-top]')?.getAttribute('data-padding-top')).toBe(
        '12px tablet:24px desktop:24px',
      );
      // Non-blocking 4: the banner is a status (e98a9a0 passed no `announce`).
      expect(before?.querySelector('[role="status"]')?.textContent).toContain("You're offline");
    });

    // e98a9a0 drew groups of two and three, and one top-line bar, in the page.
    it("loading: the mock's frames, a lead row then five (four on phones), in the same slots", () => {
      signIn('coach-r2b', ['COACH']);
      api.today = { default: query(undefined, { fetchStatus: 'fetching' }) };
      const m = mount();
      expect(m.host.querySelectorAll('[data-testid="today-skeleton-wide"]')).toHaveLength(6);
      expect(m.host.querySelectorAll('[data-testid="today-skeleton-narrow"]')).toHaveLength(5);
      // The top-line bars above the pinned chip bones on phones. Since round 13 the HTML holds the
      // one-line bar and the two-line bars, and a container query shows one or two (round 13's tests).
      const before = slot(m.host, 'before');
      expect(before?.querySelectorAll('[aria-hidden="true"] > *')).toHaveLength(3);
      expect(slot(m.host, 'pinned')?.childElementCount).toBe(1);
    });

    // Non-blocking 1. e98a9a0 moved focus to the new lead from anywhere.
    it('a lead done in the background leaves focus on a chip', () => {
      signIn('coach-r2c', ['COACH']);
      api.today = { default: query(THREE) };
      const m = mount();
      const chip = chipsIn(slot(m.host, 'pinned'))?.querySelector<HTMLElement>('[role="button"]');
      expect(chip).not.toBeNull();
      act(() => chip?.focus());
      expect(document.activeElement).toBe(chip);
      api.today = { default: query(today([overdue(2, 5), overdue(3, 2)])) };
      m.again();
      expect(status(m.host)).toBe('Demo client 1 done. Next: Demo client 2.');
      expect(document.activeElement).toBe(chip);
    });

    // Non-blocking 8. e98a9a0 asked `useToday('mine')`, a second query: skeletons and a fetch.
    it('picking "Mine" again shows the cached default queue', () => {
      signIn('admin-r2d', ['ORG_ADMIN']);
      api.today = { default: query(THREE), mine: query(undefined, { fetchStatus: 'fetching' }) };
      const m = mount();
      act(() => home.setScopeChoice('admin-r2d', 'mine'));
      expect(rowLink(1)).not.toBeNull();
      expect(m.host.querySelector('[aria-busy="true"]')).toBeNull();
    });
  });

  // Fix round 3 (conformance pass 2). Each of these fails at edffb11, by reading (the reason is on each).
  describe('fix round 3', () => {
    const dueToday = (n: number): TodayItem => ({
      ...overdue(n, 0),
      reason: { kind: 'CHECKIN_DUE', checkInId: `k${n}`, scheduledFor: '2026-12-03' },
    });
    const withDue = (items: TodayItem[], due: TodayItem[]): Today => {
      const base = today(items);
      return {
        ...base,
        groups: { ...base.groups, dueToday: due },
        counts: { ...base.counts, dueToday: due.length },
      };
    };
    const heading = (host: Element, title: string) =>
      [...host.querySelectorAll('[role="heading"]')].find((h) => h.textContent.startsWith(title));
    const WEEK = { done: 4, total: 6, endsOn: '2026-11-29' };
    const hasClients = (has: boolean) =>
      Object.assign(api.roster, { data: has ? { pages: [{ counts: { all: 3 } }] } : undefined });
    afterEach(() => {
      hasClients(false);
    });

    // Row 20. edffb11 gave the heading's wrapper no `leaving`: it stayed whole until its row was removed.
    it('a group heading leaves with its last row', () => {
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
      signIn('coach-r3a', ['COACH']);
      api.today = { default: query(withDue([overdue(1, 9)], [dueToday(5)])) };
      const m = mount();
      api.today = { default: query(withDue([], [dueToday(5)])) };
      m.again();
      expect(heading(m.host, 'Overdue')?.closest('.gymos-row-leaving')).not.toBeNull();
      expect(heading(m.host, 'Due today')).toBeDefined();
      expect(heading(m.host, 'Due today')?.closest('.gymos-row-leaving')).toBeNull();
      tick(140);
      expect(heading(m.host, 'Overdue')).toBeUndefined();
    });

    // Row 23 (review 3, non-blocking 1). edffb11 called `focus()` with no option, so the page jumped.
    it('a hand-off from the body focuses the new lead without scrolling the page', () => {
      signIn('coach-r3b', ['COACH']);
      api.today = { default: query(THREE) };
      const m = mount();
      const focus = vi.spyOn(HTMLElement.prototype, 'focus');
      api.today = { default: query(today([overdue(2, 5), overdue(3, 2)])) };
      m.again();
      expect(document.activeElement).toBe(rowLink(2));
      expect(focus).toHaveBeenLastCalledWith({ preventScroll: true });
      // From a row, the next lead still scrolls into view.
      api.today = { default: query(today([overdue(3, 2)])) };
      m.again();
      expect(document.activeElement).toBe(rowLink(3));
      expect(focus).toHaveBeenLastCalledWith({ preventScroll: false });
      focus.mockRestore();
    });

    // Rows 44 and 41. edffb11 scrolled nothing on a press, and kept "Oldest first" beside "Show all".
    it('a pressed chip scrolls into view in the phone row; its heading has Show all and no note', () => {
      const scrolled: [string, unknown][] = [];
      // jsdom has no scrollIntoView.
      Element.prototype.scrollIntoView = function scrollIntoView(this: Element, options?: unknown) {
        scrolled.push([this.id, options]);
      };
      signIn('coach-r3c', ['COACH']);
      api.today = { default: query(THREE) };
      const m = mount();
      expect(heading(m.host, 'Overdue')?.parentElement?.textContent).toContain('Oldest first');
      const chip = m.host.querySelector<HTMLElement>(
        '[data-slot="pinned"] [id="today-chip-overdue"] [role="button"]',
      );
      expect(chip).not.toBeNull();
      act(() => chip?.click());
      expect(scrolled).toEqual([['today-chip-overdue', { inline: 'center', block: 'nearest' }]]);
      const row = heading(m.host, 'Overdue')?.parentElement;
      expect(row?.textContent).toContain('Show all');
      expect(row?.textContent).not.toContain('Oldest first');
    });

    // Rows 39 and 10. edffb11 said "2 still due" in every state, and passed no top padding with no slot.
    it('all clear: the week line says what is due later, and the card sits 12 px under the bar', () => {
      signIn('coach-r3d', ['COACH']);
      api.today = { default: query({ ...THREE, week: WEEK }) };
      const m = mount();
      expect(m.host.textContent).toContain('2 still due · the week ends');
      api.today = { default: query({ ...today([]), week: WEEK }) };
      hasClients(true);
      m.again();
      expect(m.host.textContent).toContain('All clear');
      expect(m.host.textContent).toContain('2 due later this week · the week ends');
      expect(m.host.querySelector('[data-padding-top]')?.getAttribute('data-padding-top')).toBe(
        '12px tablet:24px desktop:24px',
      );
    });

    // Review 3, non-blocking 4. edffb11 asked the roster with `{ scope: 'mine' }`, a second key.
    it('an explicit "Mine" asks the roster count with the default key', () => {
      signIn('admin-r3e', ['ORG_ADMIN']);
      api.today = { default: query(today([])) };
      hasClients(true);
      mount();
      act(() => home.setScopeChoice('admin-r3e', 'mine'));
      expect(rosterOptions).toHaveBeenLastCalledWith({});
    });
  });

  // Fix round 4 (main taken in, PR #270's kit). Each of these fails at ca01dc3, by reading.
  describe('fix round 4', () => {
    // ca01dc3 put each bar in a sized box with a `100%` bone: the line's child was a Tamagui box with the
    // width as a class rule, not the bone's own pulse wrapper with the percent inline.
    it('loading: the top-line bars pass their percent to the bone, 48% and 92% on phones', () => {
      signIn('coach-r4a', ['COACH']);
      api.today = { default: query(undefined, { fetchStatus: 'fetching' }) };
      const m = mount();
      const lines = [
        ...m.host.querySelectorAll<HTMLElement>('[data-slot="before"] [aria-hidden="true"] > *'),
      ];
      const bars = lines.map((line) => {
        const bar = line.firstElementChild;
        if (!(bar instanceof HTMLElement)) throw new Error('Expected a skeleton bar');
        return bar;
      });
      // Since round 13: the one-line bar, 62%, then the two-line bars; a container query shows one set.
      expect(bars.map((bar) => bar.style.width)).toEqual(['62%', '48%', '92%']);
      // The pulse wrapper holds the bone and nothing else between.
      expect(bars.map((bar) => bar.firstElementChild?.childElementCount)).toEqual([0, 0, 0]);
    });

    // ca01dc3's button had the label only (the kit had no `icon` prop).
    it('first run: "Add your first client" carries the plus', () => {
      signIn('coach-r4b', ['COACH']);
      api.today = { default: query(today([])) };
      // A roster with no clients.
      Object.assign(api.roster, { data: { pages: [{ counts: { all: 0 } }] } });
      const m = mount();
      Object.assign(api.roster, { data: undefined });
      const add = [...m.host.querySelectorAll('[role="button"], button')].find((b) =>
        b.textContent.includes('Add your first client'),
      );
      expect(add).toBeDefined();
      expect(add?.querySelectorAll('svg')).toHaveLength(1);
      expect(add?.querySelector('svg')?.closest('[aria-hidden="true"]')).not.toBeNull();
    });
  });

  // Fix round 6 (the iPhone trace, items 4 and 6). Each of these fails at 204af43, by reading.
  describe('fix round 6', () => {
    // Item 4. 204af43: "Show all" sat in the heading row itself with -11 px margins, which Yoga counted
    // (the row was 34.67 pt on the phone). jsdom has no layout: this pins the box, not the row's height.
    it('Show all sits in a 22 px box of its own, with no negative margin', () => {
      Element.prototype.scrollIntoView = () => undefined;
      signIn('coach-r6a', ['COACH']);
      api.today = { default: query(THREE) };
      const m = mount();
      act(() =>
        m.host
          .querySelector<HTMLElement>(
            '[data-slot="pinned"] [id="today-chip-overdue"] [role="button"]',
          )
          ?.click(),
      );
      const box = m.host.querySelector('[data-testid="today-heading-action"]');
      expect(box?.textContent).toBe('Show all');
      expect(box?.parentElement?.textContent).toContain('Overdue');
      const action = box?.firstElementChild;
      if (!box || !action) throw new Error('no box around Show all');
      const boxStyle = getComputedStyle(box);
      expect([boxStyle.height, boxStyle.alignSelf, boxStyle.alignItems]).toEqual([
        '22px',
        'center',
        'center',
      ]);
      const button = getComputedStyle(action);
      expect([button.marginTop, button.marginBottom]).toEqual(['', '']);
    });

    // Item 6. 204af43 gave the number no family, so on the phone weight 600 fell on the default face.
    // Web keeps the mock's headline 16/22 (`.topline` is `.t-headline`).
    it("the top line's numbers are the headline role: 16/22 in the body face", () => {
      signIn('coach-r6b', ['COACH']);
      api.today = { default: query(THREE) };
      const m = mount();
      const digit = [
        ...m.host.querySelectorAll<HTMLElement>('[data-slot="before"] [aria-hidden="true"] span'),
      ].find((el) => el.textContent === '3' && el.childElementCount === 0);
      if (!digit) throw new Error('no digit in the top line');
      const style = getComputedStyle(digit);
      expect([style.fontSize, style.lineHeight, style.fontWeight]).toEqual(['16px', '22px', '600']);
      expect(style.fontFamily).toBe(ui.TYPE_ROLE_STYLES.headline.fontFamily);
      expect(style.fontFamily).toContain('Inter');
    });
  });

  // Fix round 7 (web re-shoot 3, NEW 5). eb5a194 held the two text bones in fixed 22 and 20 px boxes,
  // centred as one 42 px block: 8 px between the bones. The mock's grid (`.qrow` from 560 px, `.sk-q
  // .q-name` and `.q-why`) stretches both tracks over the row's free height, half each: 11 px.
  // jsdom has no layout: this pins the boxes' rules, not the measured distance.
  it('fix round 7: the wide skeleton row shares its free height between the two text boxes', () => {
    signIn('coach-r7a', ['COACH']);
    api.today = { default: query(undefined, { fetchStatus: 'fetching' }) };
    const m = mount();
    const rows = [...m.host.querySelectorAll('[data-testid="today-skeleton-wide"]')].map(
      (el) => el.firstElementChild,
    );
    const row = rows[0];
    const hairlineRow = rows[2];
    const column = row?.children[1];
    if (!row || !hairlineRow || !column) throw new Error('no wide skeleton row');
    // The row's own height is as before: 64, or 63 under its 1 px hairline.
    expect(getComputedStyle(row).minHeight).toBe('64px');
    expect(getComputedStyle(hairlineRow).minHeight).toBe('63px');
    expect(getComputedStyle(column).alignSelf).toBe('stretch');
    const boxes = [...column.children].map((box) => {
      const style = getComputedStyle(box);
      return [style.flexBasis, style.flexGrow, style.height, style.alignItems];
    });
    // jsdom applies no media rule, so these are the values below 744 px: since round 10 the reason's basis
    // is the body line there, 22. The desktop's 22 and 20 are round 10's test.
    expect(boxes).toEqual([
      ['22px', '1', '', 'center'],
      ['22px', '1', '', 'center'],
    ]);
  });

  // Fix round 8 (Phase 2's rule: a skeleton's box is the loaded text's box on the same platform). 3892402
  // set 22 and 44 as literals, 4 px short of Android's two 24 px body lines. Phone web doesn't move, so
  // this one pins the values and passes on 3892402 too; the Android values are the mobile test's
  // (`shell-native-chrome.test.tsx`), which fails there.
  it('fix round 8: the phone skeleton text boxes are one headline line and two body lines, 22 and 44 px', () => {
    signIn('coach-r8a', ['COACH']);
    api.today = { default: query(undefined, { fetchStatus: 'fetching' }) };
    const m = mount();
    const heightOf = (id: string) => {
      const box = m.host.querySelector(`[data-testid="${id}"]`);
      if (!box) throw new Error(`no ${id}`);
      return getComputedStyle(box).height;
    };
    expect(heightOf('today-skeleton-name')).toBe('22px');
    // Since round 12 the two lines are two boxes (the second goes on a wider list), 22 px each here.
    expect(
      [...m.host.querySelectorAll('[data-testid="today-skeleton-reason-line"]')].map(
        (line) => getComputedStyle(line).height,
      ),
    ).toEqual(['22px', '22px']);
    // One lead row in the page: only it has the reason box.
    expect(m.host.querySelectorAll('[data-testid="today-skeleton-reason"]')).toHaveLength(1);
    const narrow = m.host.querySelectorAll('[data-testid="today-skeleton-narrow"]');
    const quiet = narrow[1]?.firstElementChild;
    if (!quiet) throw new Error('no quiet skeleton row');
    expect(getComputedStyle(quiet).minHeight).toBe('72px');
    // Fix round 14 (N2). 4d13785 drew every quiet row 72 under a 1 px hairline, 73 apart; the loaded rows
    // are 72 apart. A row under a hairline is 71 + 1, the 1 px taken from its top padding; the first row of
    // a card (above) and the lead keep theirs. The 71 and 11 fail on 4d13785, by reading.
    const under = narrow[2]?.firstElementChild;
    if (!under?.parentElement?.parentElement) throw new Error('no second quiet skeleton row');
    expect(getComputedStyle(under.parentElement.parentElement).borderTopWidth).toBe('1px');
    expect(getComputedStyle(under).minHeight).toBe('71px');
    expect(getComputedStyle(under).paddingTop).toBe('11px');
    expect(getComputedStyle(quiet).paddingTop).toBe('12px');
    const lead = narrow[0]?.firstElementChild;
    if (!lead) throw new Error('no lead skeleton row');
    expect(getComputedStyle(lead).minHeight).toBe('72px');
    expect(getComputedStyle(lead).paddingTop).toBe('12px');
  });

  // Fix round 9, item 1 (spec layout: rows switch on the list's own width, wide from 560 px). 39571cf
  // switched the skeleton by the window alone, at 744 px: a 600 px list kept both shapes, the phone's shown.
  // Round 9's measure is native's now (`shell-native-chrome.test.tsx`).
  //
  // Fix round 12, fix 1 (web re-shoot 4, NEW 1). e9b353f switched the server's HTML by the window, at
  // 744 px (`gymos-from-tablet`, `gymos-below-tablet`), until a JS measure: the wrong shape in the first
  // frames where the window and the list disagree (windows 594 to 743 and 744 to 1169). Now a container
  // query on the rows' own box picks the shape, with no measure on web.
  // jsdom applies no container query, so this pins the HTML and the rule; that the rule shows one shape
  // from the first painted frame is the browser measure's proof (s02-round-12-proof), not this test's.
  describe('fix round 12: the skeleton shape is a container query on the list, not the window', () => {
    const skeleton = () => {
      signIn('coach-r12a', ['COACH']);
      api.today = { default: query(undefined, { fetchStatus: 'fetching' }) };
      const m = mount();
      const all = (id: string) => [...m.host.querySelectorAll(`[data-testid="${id}"]`)];
      return { m, wide: all('today-skeleton-wide'), narrow: all('today-skeleton-narrow') };
    };
    const css = () =>
      document.querySelector('style[data-href="gymos-today-skeleton"]')?.textContent ?? '';

    it('both shapes are in the HTML, each under its container class, none by the window', () => {
      const { m, wide, narrow } = skeleton();
      expect(wide.map((el) => el.className.includes('gymos-today-skel-wide'))).toEqual(
        Array.from({ length: 6 }, () => true),
      );
      expect(narrow.map((el) => el.className.includes('gymos-today-skel-narrow'))).toEqual(
        Array.from({ length: 5 }, () => true),
      );
      expect(m.host.querySelectorAll('[role="status"] [class*="-tablet"]')).toHaveLength(0);
      // The row only a wide list has (the second group's fifth) hides whole, hairline and all.
      expect(wide[5]?.parentElement?.className).toContain('gymos-today-skel-wide');
      expect(wide[4]?.parentElement?.className).not.toContain('gymos-today-skel-wide');
    });

    it("the container is the rows' own box, one per card", () => {
      const { m, wide } = skeleton();
      const lists = [...m.host.querySelectorAll('.gymos-today-skel')];
      expect(lists).toHaveLength(2);
      // The rows are its children, so its width is the width a loaded row measures.
      expect(
        wide.map((el) => lists.findIndex((list) => list === el.parentElement?.parentElement)),
      ).toEqual([0, 1, 1, 1, 1, 1]);
      expect(m.host.querySelector('[data-testid="today-skeleton-measure"]')?.parentElement).toBe(
        lists[0],
      );
    });

    it('the rule: wide from 560 px of the container, narrow below', () => {
      skeleton();
      expect(css()).toContain('.gymos-today-skel{container-type:inline-size}');
      expect(css()).toContain('.gymos-today-skel-wide{display:none!important}');
      expect(css()).toContain(
        '@container (min-width:560px){.gymos-today-skel-wide{display:flex!important}.gymos-today-skel-narrow{display:none!important}}',
      );
    });

    // Fix 2 (web re-shoot 4, NEW 2). e9b353f held the narrow lead at two 22 px reason lines and a 44 px
    // action at every width (178): the loaded lead is 156 on a list of 363 px or more (one reason line) and
    // 150 from a 744 px window (a 20 px body line and the 40 px button), so the list moved 22 to 28 px.
    it('the narrow lead: the second reason line goes from 363 px of list', () => {
      const { narrow } = skeleton();
      const lines = [
        ...(narrow[0]?.querySelectorAll('[data-testid="today-skeleton-reason-line"]') ?? []),
      ];
      expect(lines.map((line) => line.className.includes('gymos-today-skel-reason-2'))).toEqual([
        false,
        true,
      ]);
      expect(css()).toContain(
        '@container (min-width:363px){.gymos-today-skel-reason-2{display:none!important}}',
      );
    });

    it('the narrow lead: a reason line and the action take the loaded heights, 22 and 44, 20 and 40 from 744 px', () => {
      const { narrow } = skeleton();
      const sheetRules = [...document.styleSheets].flatMap((sheet) =>
        [...sheet.cssRules].map((rule) => rule.cssText),
      );
      // The box's own rules that set its height (its classes are atomic), each as "<its media>: <the height>".
      const heightsOf = (id: string) => {
        const box = narrow[0]?.querySelector(`[data-testid="${id}"]`);
        if (!box) throw new Error(`no ${id}`);
        return sheetRules
          .filter(
            (rule) =>
              /[{ ]height: /.test(rule) && [...box.classList].some((c) => rule.includes(`.${c}`)),
          )
          .map((rule) => {
            const media = /^@media ([^{]+?) \{/.exec(rule)?.[1] ?? 'below 744';
            return `${media}: ${/[{ ]height: ([^;]+);/.exec(rule)?.[1]}`;
          });
      };
      const TABLET = '(min-width: 744px) and (max-width: 1199.98px)';
      const DESKTOP = '(min-width: 1200px)';
      expect(heightsOf('today-skeleton-reason-line')).toEqual([
        'below 744: 22px',
        `${TABLET}: 20px`,
        `${DESKTOP}: 20px`,
      ]);
      expect(heightsOf('today-skeleton-action')).toEqual([
        'below 744: 44px',
        `${TABLET}: 40px`,
        `${DESKTOP}: 40px`,
      ]);
    });
  });

  // Fix round 13 (round 12's measure: the list's top moved when the data landed). 7e0cd5e drew the top
  // line's skeleton by the window (two bars below 744 px, one from it) and the chips' as one unwrapped row
  // of five fixed bones: 22 px taller than the loaded line from 497 px of box below 744, and 22 + 52 px
  // shorter than the loaded line and chips in a narrow column from 744. Each test fails there, by reading.
  // jsdom applies no container query, no media rule and no layout, so these pin the HTML, the rules and
  // the values; that the boxes match the loaded ones is the browser measure's proof (s02-round-13-proof).
  describe("fix round 13: the top line's and the chips' skeletons take the loaded boxes", () => {
    const loading = () => {
      signIn('coach-r13a', ['COACH']);
      api.today = { default: query(undefined, { fetchStatus: 'fetching' }) };
      const m = mount();
      return (id: string) => [...m.host.querySelectorAll(`[data-testid="${id}"]`)];
    };

    it('the top line: its own box is the container, with the one-line bar and the two-line bars under their classes', () => {
      const all = loading();
      // The phone's slot and the page's, both the same HTML: no bar count by the window.
      const tops = all('today-top-line-skeleton');
      expect(tops).toHaveLength(2);
      for (const top of tops) {
        expect(top.className).toContain('gymos-today-skel-top');
        expect(
          [...top.children].map((bar) =>
            bar.className.includes('gymos-today-skel-top-one') ? 'one' : 'two',
          ),
        ).toEqual(['one', 'two', 'two']);
        expect([...top.children].map((bar) => bar.className.includes('gymos-today-skel-top-two')))
          // The one-line bar isn't also a two-line bar.
          .toEqual([false, true, true]);
      }
      // A bar's box is one headline line, as the loaded line's.
      expect(all('today-top-line-skeleton-bar').map((bar) => getComputedStyle(bar).height)).toEqual(
        Array.from({ length: 6 }, () => '22px'),
      );
    });

    it('the top line: one line from 496.5 px of its box, two below', () => {
      loading();
      const css =
        document.querySelector('style[data-href="gymos-today-skeleton"]')?.textContent ?? '';
      expect(css).toContain('.gymos-today-skel-top{container-type:inline-size}');
      expect(css).toContain('.gymos-today-skel-top-one{display:none!important}');
      expect(css).toContain(
        '@container (min-width:496.5px){.gymos-today-skel-top-one{display:flex!important}.gymos-today-skel-top-two{display:none!important}}',
      );
    });

    it("the chips: a bone per chip at the fixture's widths, wrapping as the loaded row; the pinned phone row doesn't wrap", () => {
      const all = loading();
      const rows = all('today-chips-skeleton');
      // The pinned phone row, then the page's.
      expect(rows.map((row) => getComputedStyle(row).flexWrap)).toEqual(['', 'wrap']);
      expect(rows.map((row) => getComputedStyle(row).gap)).toEqual(['8px', '8px']);
      const sheetRules = [...document.styleSheets].flatMap((sheet) =>
        [...sheet.cssRules].map((rule) => rule.cssText),
      );
      const TABLET = '(min-width: 744px) and (max-width: 1199.98px)';
      const DESKTOP = '(min-width: 1200px)';
      const from744 = ['102.5px', '112.5px', '86.9px', '136px', '107.4px'];
      for (const row of rows) {
        const bones = [...row.querySelectorAll('[data-testid="today-chips-skeleton-bone"]')];
        // jsdom applies no media rule: these are the widths below 744 px.
        expect(bones.map((bone) => getComputedStyle(bone).width)).toEqual([
          '108px',
          '118.9px',
          '91.3px',
          '144.1px',
          '113.4px',
        ]);
        // A bone that shrank would never wrap.
        expect(bones.map((bone) => getComputedStyle(bone).flexShrink)).toEqual(
          Array.from({ length: 5 }, () => '0'),
        );
        // Each bone's own width rules under a media (its classes are atomic), as "<its media>: <the width>".
        const widths = bones.map((bone) =>
          sheetRules
            .filter(
              (rule) =>
                rule.startsWith('@media') &&
                /[{ ]width: /.test(rule) &&
                [...bone.classList].some((c) => rule.includes(`.${c}`)),
            )
            .map(
              (rule) =>
                `${/^@media ([^{]+?) \{/.exec(rule)?.[1]}: ${/[{ ]width: ([^;]+);/.exec(rule)?.[1]}`,
            ),
        );
        expect(widths).toEqual(from744.map((w) => [`${TABLET}: ${w}`, `${DESKTOP}: ${w}`]));
      }
    });
  });

  // Fix round 10 (round 8's rule: the box takes the role's line). 8ab367c held the wide reason box at 20
  // at every window width: 2 px short of the body line's 22 between a 560 px list and a 744 px window.
  // jsdom applies no media rule, so the computed value is the one below 744; the rules give the rest.
  it('fix round 10: the wide skeleton boxes take the role lines, 22 and 22 below 744 px, 22 and 20 from it', () => {
    signIn('coach-r10a', ['COACH']);
    api.today = { default: query(undefined, { fetchStatus: 'fetching' }) };
    const m = mount();
    const sheetRules = [...document.styleSheets].flatMap((sheet) =>
      [...sheet.cssRules].map((rule) => rule.cssText),
    );
    const basisOf = (id: string) => {
      const box = m.host.querySelector(`[data-testid="${id}"]`);
      if (!box) throw new Error(`no ${id}`);
      // The box's own rules that set a basis (its classes are atomic), each as "<its media>: <the basis>".
      return sheetRules
        .filter(
          (rule) =>
            rule.includes('flex-basis') && [...box.classList].some((c) => rule.includes(`.${c}`)),
        )
        .map((rule) => {
          const media = /^@media ([^{]+?) \{/.exec(rule)?.[1] ?? 'below 744';
          return `${media}: ${/flex-basis: ([^;]+);/.exec(rule)?.[1]}`;
        });
    };
    const TABLET = '(min-width: 744px) and (max-width: 1199.98px)';
    const DESKTOP = '(min-width: 1200px)';
    expect(basisOf('today-skeleton-wide-name')).toEqual([
      'below 744: 22px',
      `${TABLET}: 22px`,
      `${DESKTOP}: 22px`,
    ]);
    expect(basisOf('today-skeleton-wide-reason')).toEqual([
      'below 744: 22px',
      `${TABLET}: 20px`,
      `${DESKTOP}: 20px`,
    ]);
  });

  // Fix round 5 (Phase 2's calls on the web re-shoot). Each of these fails at 465aa31, by reading.
  describe('fix round 5', () => {
    const classOf = (el: Element | null | undefined) => el?.getAttribute('class') ?? '';

    // Item 17. 465aa31 drew "In the list:" as a bare text, without the 8 px a key group has after it.
    it('the keyboard hint: "In the list:" sits in the same box as a key group', () => {
      signIn('coach-r5a', ['COACH']);
      api.today = { default: query(THREE) };
      const m = mount();
      const label = [...m.host.querySelectorAll('span')].find(
        (el) => el.textContent === 'In the list:' && el.childElementCount === 0,
      );
      const box = label?.parentElement;
      expect(box?.parentElement?.childElementCount).toBe(4);
      expect(classOf(box)).not.toBe('');
      expect(classOf(box)).toBe(classOf(box?.nextElementSibling));
    });

    // Items 42 and 43. 465aa31: every wide row 64 under a 1 px hairline (a 65 px pitch), and the rail's
    // activity bones 140 then 180 wide.
    it('loading: wide rows under a hairline are 63 px, and the rail bones are 58% then 40%', () => {
      signIn('coach-r5b', ['COACH']);
      api.today = { default: query(undefined, { fetchStatus: 'fetching' }) };
      const m = mount();
      const wide = [...m.host.querySelectorAll('[data-testid="today-skeleton-wide"]')].map((el) =>
        classOf(el.firstElementChild),
      );
      // The lead's row and the second group's first row have no hairline; the four after it do.
      // The class is the row's style rules, so a different class is a different height.
      expect(wide).toHaveLength(6);
      expect(wide[0]).toBe(wide[1]);
      expect(new Set(wide.slice(2)).size).toBe(1);
      expect(wide[2]).not.toBe(wide[0]);
      const widths = [...m.host.querySelectorAll<HTMLElement>('[data-slot="page"] *')]
        .map((el) => el.style.width)
        .filter((width) => width === '58%' || width === '40%');
      expect(widths).toEqual(['58%', '40%', '58%', '40%', '58%', '40%']);
    });

    // Item 38. 465aa31: the link sat beside the button in one stack, with no box of its own.
    it('first run: the link has its own box under the button', () => {
      signIn('coach-r5c', ['COACH']);
      api.today = { default: query(today([])) };
      Object.assign(api.roster, { data: { pages: [{ counts: { all: 0 } }] } });
      const m = mount();
      Object.assign(api.roster, { data: undefined });
      const link = [...m.host.querySelectorAll('[role="button"], button')].find((b) =>
        b.textContent.includes('See how targets are calculated'),
      );
      // The stack that holds both; its child around the link is Today's box, not the kit's theme element.
      let box: Element | null | undefined = link;
      while (box && !box.parentElement?.textContent.includes('Add your first client'))
        box = box.parentElement;
      expect(box).not.toBe(link);
      expect(box?.textContent).toBe('See how targets are calculated');
      expect(classOf(box)).not.toContain('is_Theme');
    });
  });

  // O152. The first half also held at 6a45c90; the switch's name there was "Whose clients".
  it('O152: an admin with no coach profile gets no switch; one who coaches gets it', () => {
    signIn('admin-o152', ['ORG_ADMIN']);
    api.today = { default: query(today([overdue(1, 9)], 'all')) };
    const m = mount();
    expect(switchOf(m.host)).toBeNull();
    expect(m.host.querySelector('[role="radio"]')).toBeNull();
    expect(rowLink(1)).not.toBeNull();

    signIn('admin-o152-coach', ['ORG_ADMIN']);
    api.today = { default: query(today([overdue(1, 9)], 'mine')) };
    m.again();
    expect(switchOf(m.host)?.querySelectorAll('[role="radio"]')).toHaveLength(2);
  });
});
