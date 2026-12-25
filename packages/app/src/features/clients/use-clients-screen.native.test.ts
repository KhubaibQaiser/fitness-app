import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { commit, render, resetRuntime, unmount } from '../../glass-deck/fake-react-test-runtime';
import { tellLeaving } from '../../lib/leaving';

const mocks = vi.hoisted(() => {
  const state: {
    query: { q: string; show: string; sort: string } | null;
    push: ReturnType<typeof vi.fn>;
    offline: boolean;
    params: Record<string, string | undefined>;
  } = {
    query: null,
    push: vi.fn(),
    offline: false,
    params: {},
  };
  return state;
});

// The fake runtime has no `useSyncExternalStore`: a store's current value is all one render needs here.
vi.mock('react', async () => ({
  ...(await import('../../glass-deck/fake-react-test-runtime')).fakeReact,
  useSyncExternalStore: (_subscribe: unknown, get: () => unknown) => get(),
}));
// Metro takes a `.native` file over the plain one (React Native's platform-specific extensions,
// https://reactnative.dev/docs/platform-specific-code#platform-specific-extensions); Vitest does not, so each
// web-only split points at its native file here, as the iPhone bundle resolves it.
vi.mock('./clients-platform', () => import('./clients-platform.native'));
vi.mock('../../lib/use-address-params', () => import('../../lib/use-address-params.native'));
vi.mock('solito/build/params/use-route', () => ({ useRoute: () => ({ params: mocks.params }) }));
vi.mock('solito/build/router/use-navigation', () => ({
  useNavigation: () => ({
    setParams: (params: Record<string, string | undefined>) => {
      mocks.params = { ...mocks.params, ...params };
    },
  }),
}));
vi.mock('./use-clients-keys', () => import('./use-clients-keys.native'));
vi.mock('./use-clients-wheel', () => import('./use-clients-wheel.native'));
vi.mock('react-native', () => ({ useWindowDimensions: () => ({ width: 390, height: 844 }) }));
vi.mock('@gymos/platform', () => ({
  storage: { getItem: () => null, setItem: () => undefined },
  useGlassAccessibility: () => ({}),
  useSafeAreaInsets: () => ({ top: 47, bottom: 34 }),
}));
// The real breakpoints (shared design.md 2), without the kit's React Native parts (as clients-layout.test.ts).
vi.mock('@gymos/ui', () => ({
  GD_LIST: {
    tray: { padY: 8, gapBelowPlate: 12 },
    hold: { arrowKey: 4000 },
    touchPressDelayMs: 70,
  },
  GD_SHELL: { pad: { top: 24, end: 16, bottom: 24, start: 248 }, headerHeight: 76 },
  gdBreakpoint: (w: number) => (w >= 1280 ? 'desktop' : w >= 1024 ? 'compact' : 'phone'),
  gdPlateHeight: () => 92,
  gdRowHeight: (l: string) => (l === 'phone' ? 68 : 56),
  gdMoveLensHoldMs: () => 0,
  gdPlatePinned: () => false,
  glassDeckLook: () => ({}),
  useGdColors: () => ({}),
  useReducedMotion: () => false,
}));
vi.mock('../../glass-deck/use-gd-list-window', () => ({
  useGdListWindow: () => ({
    start: 0,
    end: 10,
    moveTo: () => undefined,
    onScroll: () => undefined,
    onLayout: () => undefined,
  }),
}));
vi.mock('../../glass-deck/use-gd-sidebar-compact', () => ({ useGdContentStart: () => 0 }));
vi.mock('../shell/use-app-router', () => ({
  useAppRouter: () => ({ push: mocks.push, replace: () => undefined }),
}));
const ROW = { id: 'c1', name: 'Ava Brooks' };
vi.mock('./use-clients-roster', () => ({
  useClientsRoster: (query: { q: string; show: string; sort: string }) => {
    mocks.query = query;
    return {
      loading: false,
      failed: false,
      stale: false,
      offline: mocks.offline,
      counts: { all: 1, attention: 0, new: 1, onTrack: 0 },
      count: 1,
      pages: new Map([[0, [ROW]]]),
      failedPages: [],
      retry: () => undefined,
    };
  },
}));
vi.mock('./use-clients-chip-counts', () => ({ useClientsChipCounts: () => null }));

beforeEach(() => {
  resetRuntime();
  vi.useFakeTimers();
  mocks.query = null;
  mocks.offline = false;
  mocks.params = {};
  mocks.push.mockReset();
});
afterEach(() => {
  unmount();
  vi.useRealTimers();
});

const mount = async () => {
  const { useClientsScreen } = await import('./use-clients-screen');
  const frame = () => {
    const m = render(() => useClientsScreen());
    commit();
    return m;
  };
  return frame;
};

describe('the Clients model on native (design.md 8.3: the parameters of its route, no keys)', () => {
  it('runs with no browser: no window, no document, no history', async () => {
    expect(typeof window).toBe('undefined');
    expect(typeof document).toBe('undefined');
    const frame = await mount();
    frame();
    expect(mocks.query).toEqual({ q: '', show: 'all', sort: 'status' });
  });

  it('opens a link on its chip, order and search, and follows a later link', async () => {
    mocks.params = { show: 'attention', sort: 'name', q: 'adn' };
    const frame = await mount();
    expect(frame().typed).toBe('adn');
    expect(mocks.query).toEqual({ q: 'adn', show: 'attention', sort: 'name' });
    mocks.params = { q: 'bil' };
    frame();
    expect(frame().typed).toBe('bil');
    vi.advanceTimersByTime(1000);
    frame();
    expect(mocks.query).toEqual({ q: 'bil', show: 'all', sort: 'status' });
  });

  it('asks for a typed search 250 ms after the last key', async () => {
    const frame = await mount();
    frame().onType('adn');
    frame();
    expect(mocks.query?.q).toBe('');
    vi.advanceTimersByTime(250);
    expect(frame().typed).toBe('adn');
    expect(mocks.query?.q).toBe('adn');
  });

  it('drops a search still waiting when the coach leaves, so it cannot cancel the move', async () => {
    const frame = await mount();
    frame().onType('adn');
    frame();
    tellLeaving('/clients/c2');
    vi.advanceTimersByTime(1000);
    frame();
    expect(mocks.query?.q).toBe('');
  });

  it('asks for a dropped search again once the other client is open', async () => {
    const { useClientsScreen } = await import('./use-clients-screen');
    let openId = 'c1';
    const frame = () => {
      const model = render(() => useClientsScreen(openId));
      commit();
      return model;
    };
    frame().onType('adn');
    frame();
    tellLeaving('/clients/c2');
    openId = 'c2';
    frame();
    vi.advanceTimersByTime(250);
    frame();
    expect(mocks.query?.q).toBe('adn');
  });

  it('keeps the chip and the order in the route', async () => {
    const frame = await mount();
    frame().onChip('attention');
    frame().onSort();
    const m = frame();
    expect(m.show).toBe('attention');
    expect(m.sort).toBe('name');
    expect(mocks.query).toEqual({ q: '', show: 'attention', sort: 'name' });
  });

  it('says when the connection goes and when it is back (shared 9.29)', async () => {
    const frame = await mount();
    frame();
    expect(frame().say).toBe('');
    mocks.offline = true;
    frame();
    expect(frame().say).toBe('Offline. Showing the last update.');
    mocks.offline = false;
    frame();
    expect(frame().say).toBe('Back online.');
  });

  it('opens a client by the router, and the fallback for a route that never lands needs no history', async () => {
    const frame = await mount();
    frame().onRow(0);
    expect(mocks.push).toHaveBeenCalledWith('/clients/c1');
    // The open is under way: a second tap on the row does not ask the router again.
    frame().onRow(0);
    expect(mocks.push).toHaveBeenCalledTimes(1);
    // The list comes back if the page has not replaced it (LAND_WAIT_MS).
    vi.advanceTimersByTime(5000);
    expect(frame().away).toBe(false);
  });
});
