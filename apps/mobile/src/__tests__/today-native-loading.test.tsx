import { act, render, screen } from '@testing-library/react-native';
import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { depthPlace } from '@gymos/app/features/today-deck/today-native-frames';
import { TodayNativeScreen } from '@gymos/app/features/today-deck/today-native-screen.native';
import type { Today } from '@gymos/contracts';
import { tamaguiConfig, TamaguiProvider } from '@gymos/ui';

/**
 * PR 8 pass 10, native. O235: while Today loads, the deck's place shows three skeleton cards placed as the
 * loaded front card and the two strips behind it. O236: no week ring and no week text while loading; the
 * week appears once the answer has one, and never when it has none. Jest lays nothing out, so places are
 * checked as the styles the loaded stack is given (`depthPlace`), not as measured boxes.
 */

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual<object>('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
// TodayNativeScreen listens for focus to re-place the sky (O237); this test has no navigator.
jest.mock('solito/build/router/use-navigation', () => ({
  useNavigation: () => ({ addListener: () => () => undefined }),
}));
jest.mock('solito/navigation', () => ({
  ...jest.requireActual<object>('solito/navigation'),
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), back: jest.fn() }),
  usePathname: () => '/',
}));
const mockApi: { today: unknown } = { today: undefined };
jest.mock('@gymos/app/api', () => ({
  ...jest.requireActual<object>('@gymos/app/api'),
  useToday: () => mockApi.today,
  // The dock reads the Inbox count from the pulse; pending here, so it shows none.
  usePulse: () => ({ isError: false, data: undefined }),
}));

const answer = (data: Today | undefined) => ({
  data,
  isError: false,
  error: null,
  fetchStatus: data === undefined ? 'fetching' : 'idle',
  refetch: () => Promise.resolve(),
});
const today = (week: NonNullable<Today['week']> | null): Today => ({
  scope: 'mine',
  groups: {
    redFlags: [],
    plansBlocked: [],
    overdue: [1, 2, 3].map((n) => ({
      clientId: `c${n}`,
      clientName: `Demo client ${n}`,
      lastWeight: null,
      weights: [
        { kg: 80 + n, at: '2026-11-15' },
        { kg: 79.5 + n, at: '2026-11-22' },
      ],
      notes: [],
      livePlan: null,
      reason: {
        kind: 'CHECKIN_OVERDUE' as const,
        checkInId: `k${n}`,
        scheduledFor: '2026-11-20',
        daysOverdue: n,
      },
      coach: null,
      detail: null,
    })),
    dueToday: [],
    drafts: [],
    intakeDrafts: [],
  },
  counts: { redFlags: 0, plansBlocked: 0, overdue: 3, dueToday: 0, drafts: 0, intakeDrafts: 0 },
  nextDueOn: '2026-12-09',
  week,
  activity: [],
});

const METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};
// The coach shell gives Today its Gesture Handler root (native S1, O409).
const tree = () => (
  <SafeAreaProvider initialMetrics={METRICS}>
    <TamaguiProvider config={tamaguiConfig} defaultTheme="light">
      <GestureHandlerRootView>
        <TodayNativeScreen />
      </GestureHandlerRootView>
    </TamaguiProvider>
  </SafeAreaProvider>
);
const HIDDEN = { includeHiddenElements: true } as const;
const ring = () => screen.queryAllByLabelText(/check-ins done this week$/);
const weekText = () => screen.queryAllByText('this week', { includeHiddenElements: true });
const flat = (style: unknown) =>
  StyleSheet.flatten(style as StyleProp<ViewStyle>) as Record<string, unknown>;
/** The title block: the nearest box above the "Today" heading with a minimum height (the row's 56). */
const titleBlock = () => {
  let node = screen.getByRole('heading', { name: 'Today' }).parent;
  while (node !== null && flat(node.props.style).minHeight === undefined) node = node.parent;
  return node;
};

// Each case renders the whole screen twice (sky, glass, deck, dock); 5 s ran out on a loaded host.
jest.setTimeout(20_000);
beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

describe('native Today while loading (PR 8 pass 10)', () => {
  it('O235: three skeleton cards, the two behind placed as the loaded cards at depth 1 and 2', async () => {
    mockApi.today = answer(undefined);
    await render(tree());
    await act(() => jest.advanceTimersByTime(200));
    const front = flat(screen.getByTestId('today-skeleton-card-0', HIDDEN).props.style);
    expect(front).toMatchObject({ position: 'absolute', top: 0, bottom: 0, start: 0, end: 0 });
    expect(front.transform).toBeUndefined();
    for (const d of [1, 2] as const) {
      const style = flat(screen.getByTestId(`today-skeleton-card-${d}`, HIDDEN).props.style);
      const place = depthPlace(d);
      expect(style).toMatchObject({ position: 'absolute', top: 0, bottom: 0, start: 0, end: 0 });
      expect(style.transformOrigin).toBe('50% 0%');
      expect(style.transform).toEqual([{ translateY: place.y }, { scale: place.scale }]);
    }
  });

  it('O236: no ring and no week text while loading; both after an answer with a week', async () => {
    mockApi.today = answer(undefined);
    const view = await render(tree());
    await act(() => jest.advanceTimersByTime(200));
    expect(ring()).toHaveLength(0);
    expect(weekText()).toHaveLength(0);
    const loadingMin = flat(titleBlock()?.props.style).minHeight;

    mockApi.today = answer(today({ done: 2, total: 8, endsOn: '2026-12-13' }));
    await view.rerender(tree());
    await act(() => jest.advanceTimersByTime(1000));
    expect(ring().length).toBeGreaterThan(0);
    expect(weekText().length).toBeGreaterThan(0);
    // The row keeps the title's 56 in both states (the week group is 56 too).
    expect(loadingMin).toBe(56);
    expect(flat(titleBlock()?.props.style).minHeight).toBe(56);
  });

  it('O236: an answer with no week never shows the ring', async () => {
    mockApi.today = answer(undefined);
    const view = await render(tree());
    await act(() => jest.advanceTimersByTime(200));
    mockApi.today = answer(today(null));
    await view.rerender(tree());
    await act(() => jest.advanceTimersByTime(1000));
    expect(ring()).toHaveLength(0);
    expect(weekText()).toHaveLength(0);
    expect(flat(titleBlock()?.props.style).minHeight).toBe(56);
  });
});
