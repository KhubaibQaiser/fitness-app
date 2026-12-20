import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { commit, render, resetRuntime, unmount } from '../../glass-deck/fake-react-test-runtime';

const mocks = vi.hoisted(() => {
  const listeners = {
    focus: [] as (() => void)[],
    blur: [] as (() => void)[],
    tab: [] as (() => void)[],
  };
  return {
    listeners,
    subscribe: (to: (() => void)[]) => (listener: () => void) => {
      to.push(listener);
      return () => to.splice(to.indexOf(listener), 1);
    },
    refetchQueries: vi.fn(() => Promise.resolve()),
    // The model as the hook sees it: the open page it was given, and whether it is away (an open under way).
    model: {
      openIds: [] as (string | null)[],
      away: false,
      onRow: vi.fn((index: number): string | null => `c${index}`),
    },
  };
});

vi.mock('react', async () => (await import('../../glass-deck/fake-react-test-runtime')).fakeReact);
vi.mock('@tanstack/react-query', () => ({
  useQueryClient: () => ({ refetchQueries: mocks.refetchQueries, invalidateQueries: vi.fn() }),
}));
vi.mock('react-native', () => ({ AccessibilityInfo: { announceForAccessibility: vi.fn() } }));
vi.mock('react-native-reanimated', () => ({
  useAnimatedRef: () => ({ current: null }),
  useAnimatedStyle: () => ({}),
  useScrollOffset: () => ({ value: 0 }),
}));
vi.mock('../../api', () => ({ qk: { rosterAll: ['roster'] } }));
vi.mock('./clients-native-list', () => ({
  clientsNativeItem: () => ({ length: 68, offset: 0, index: 0 }),
  clientsNativeKey: (index: number) => `k${index}`,
  clientsNativeShows: () => ({ shows: 'rows', rows: 3 }),
  clientsPlateHold: () => 0,
}));
vi.mock('./clients-pages', () => ({ clientsFailedAt: () => ({}) }));
vi.mock('./use-clients-native-motion.native', () => ({ useClientsNativeMotion: () => ({}) }));
vi.mock('./use-clients-screen', () => ({
  useClientsScreen: (openId: string | null) => {
    mocks.model.openIds.push(openId);
    return {
      away: mocks.model.away,
      onRow: mocks.model.onRow,
      layout: { titleHeight: 0, loadingRows: 3 },
      roster: { failed: false, loading: false, count: 3, failedPages: [] },
      firstRun: false,
      say: '',
      rowAt: () => null,
    };
  },
}));

const { useClientsNativeScreen } = await import('./use-clients-native-screen.native');

const { listeners, subscribe } = mocks;
const onScreenFocus = subscribe(listeners.focus);
const onScreenBlur = subscribe(listeners.blur);
const onTabFocus = subscribe(listeners.tab);
/** One render and its commit, as React does after a state change. */
const step = () => {
  const out = render(() => useClientsNativeScreen(onScreenFocus, onScreenBlur, onTabFocus));
  commit();
  return out;
};
const lastOpen = () => mocks.model.openIds.at(-1);
const emit = (to: (() => void)[]) => {
  for (const listener of [...to]) listener();
};

beforeEach(() => {
  resetRuntime();
  listeners.focus.length = 0;
  listeners.blur.length = 0;
  listeners.tab.length = 0;
  mocks.model.openIds = [];
  mocks.model.away = false;
  mocks.model.onRow.mockReset();
  mocks.model.onRow.mockImplementation((index: number) => `c${index}`);
  mocks.refetchQueries.mockClear();
});
afterEach(() => unmount());

describe('useClientsNativeScreen: the open page across a push', () => {
  it('asks the model once per tap and keeps the open page empty until the push covers the roster', () => {
    const s = step();
    s.onRow(2);
    expect(mocks.model.onRow).toHaveBeenCalledTimes(1);
    expect(mocks.model.onRow).toHaveBeenCalledWith(2);
    // The model is away now; its landing fallback runs because the open page is still empty.
    mocks.model.away = true;
    step();
    expect(lastOpen()).toBeNull();
    emit(listeners.blur);
    step();
    expect(lastOpen()).toBe('c2');
  });

  it('takes the open page from a blur that comes before the roster has rendered the tap', () => {
    // React Navigation emits the blur as the push starts, in the same turn as the tap.
    const s = step();
    s.onRow(5);
    emit(listeners.blur);
    mocks.model.away = true;
    step();
    expect(lastOpen()).toBe('c5');
  });

  it('records nothing for a tap the model turns down', () => {
    const s = step();
    s.onRow(1);
    mocks.model.onRow.mockReturnValue(null);
    s.onRow(4);
    mocks.model.away = true;
    step();
    emit(listeners.blur);
    step();
    expect(lastOpen()).toBe('c1');
  });

  it('leaves the open page empty when the push lands after the fallback brought the list back', () => {
    const s = step();
    s.onRow(0);
    mocks.model.away = true;
    step();
    // `LAND_WAIT_MS` passed: the model is back.
    mocks.model.away = false;
    step();
    emit(listeners.blur);
    step();
    expect(lastOpen()).toBeNull();
  });

  it('leaves the open page empty on a blur with no tap (another tab chosen)', () => {
    step();
    mocks.model.away = true;
    step();
    emit(listeners.blur);
    step();
    expect(lastOpen()).toBeNull();
  });

  it('clears the open page when the roster is in view again, and a stale tap with it', () => {
    const s = step();
    s.onRow(3);
    mocks.model.away = true;
    step();
    emit(listeners.blur);
    step();
    expect(lastOpen()).toBe('c3');
    emit(listeners.focus);
    mocks.model.away = false;
    step();
    expect(lastOpen()).toBeNull();
    // A tap whose push never covered the roster is gone after the focus too.
    s.onRow(1);
    emit(listeners.focus);
    mocks.model.away = true;
    step();
    emit(listeners.blur);
    step();
    expect(lastOpen()).toBeNull();
  });
});

describe('useClientsNativeScreen: the read on focus', () => {
  it('reads the stale active roster again on each focus, keeping a read still running', () => {
    step();
    emit(listeners.focus);
    emit(listeners.focus);
    expect(mocks.refetchQueries).toHaveBeenCalledTimes(2);
    expect(mocks.refetchQueries).toHaveBeenCalledWith(
      { queryKey: ['roster'], stale: true, type: 'active' },
      { cancelRefetch: false },
    );
  });

  it('unsubscribes from every event on unmount', () => {
    step();
    unmount();
    expect(listeners.focus).toHaveLength(0);
    expect(listeners.blur).toHaveLength(0);
    expect(listeners.tab).toHaveLength(0);
  });
});
