import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { commit, render, resetRuntime, unmount } from '../../glass-deck/fake-react-test-runtime';

const mocks = vi.hoisted(() => {
  const items: unknown[] = [];
  return { push: vi.fn(), mark: vi.fn(), items };
});

// The fake runtime has no `useSyncExternalStore`: a store's current value is all one render needs here.
vi.mock('react', async () => ({
  ...(await import('../../glass-deck/fake-react-test-runtime')).fakeReact,
  useSyncExternalStore: (_subscribe: unknown, get: () => unknown) => get(),
}));
vi.mock('@tanstack/react-query', () => ({
  onlineManager: { subscribe: () => () => undefined, isOnline: () => true },
}));
// Metro takes a `.native` file over the plain one (React Native's platform-specific extensions,
// https://reactnative.dev/docs/platform-specific-code#platform-specific-extensions); Vitest does not, so each
// web-only split points at its native file here, as the iPhone bundle resolves it.
vi.mock('./inbox-platform', () => import('./inbox-platform.native'));
vi.mock('./use-inbox-keys', () => import('./use-inbox-keys.native'));
vi.mock('./use-inbox-motion', () => import('./use-inbox-motion.native'));
vi.mock('react-native', () => ({ useWindowDimensions: () => ({ width: 390, height: 844 }) }));
vi.mock('@gymos/platform', () => ({
  useGlassAccessibility: () => ({}),
  useSafeAreaInsets: () => ({ top: 47, bottom: 34 }),
}));
vi.mock('@gymos/ui', () => ({
  GD_LIST: { hold: { arrowKey: 4000 }, touchPressDelayMs: 70, tray: { gapBelowPlate: 12 } },
  GD_SHELL: { pad: { top: 24, end: 16, bottom: 24, start: 248 }, headerHeight: 76 },
  gdBreakpoint: (w: number) => (w >= 1280 ? 'desktop' : w >= 1024 ? 'compact' : 'phone'),
  gdPlatePinned: () => false,
  gdPlateShadowWith: () => ({}),
  glassDeckLook: () => ({}),
  useGdColors: () => ({}),
  useReducedMotion: () => false,
}));
vi.mock('../../glass-deck/use-gd-sidebar-compact', () => ({ useGdContentStart: () => 0 }));
vi.mock('../shell/use-app-router', () => ({
  useAppRouter: () => ({ push: mocks.push, replace: () => undefined }),
}));
vi.mock('../../api', () => ({
  useNotifications: () => ({
    data: { items: mocks.items },
    isError: false,
    fetchStatus: 'idle',
    refetch: () => Promise.resolve(),
  }),
  usePulse: () => ({ isError: false, data: { pulse: { unreadCount: 1 } } }),
  useMarkNotices: () => ({ mutate: mocks.mark }),
}));

const NOW = Date.parse('2026-12-20T09:00:00.000Z');
const NOTICE = {
  id: 'n1',
  type: 'RED_FLAG',
  priority: 'HIGH',
  payload: {},
  deepLink: '/clients/c1',
  readAt: null,
  createdAt: '2026-12-20T08:00:00.000Z',
  clientName: 'Ava Brooks',
  overdueDays: null,
};

beforeEach(() => {
  resetRuntime();
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
  // React Native has these two as globals; Node does not.
  vi.stubGlobal('requestAnimationFrame', (run: () => void) => setTimeout(run, 16));
  vi.stubGlobal('cancelAnimationFrame', (id: ReturnType<typeof setTimeout>) => clearTimeout(id));
  mocks.push.mockReset();
  mocks.mark.mockReset();
  mocks.items = [NOTICE];
});
afterEach(() => {
  unmount();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const mount = async () => {
  const { useInboxScreen } = await import('./use-inbox-screen');
  return () => {
    const m = render(() => useInboxScreen());
    commit();
    return m;
  };
};

const firstNotice = (m: Awaited<ReturnType<Awaited<ReturnType<typeof mount>>>>) => {
  for (const e of m.drawn) if (e.type === 'row') return e.notice;
  throw new Error('no notice row drawn');
};

describe('the Inbox model on native (no DOM: no focus moves, no keys, no measured motion)', () => {
  it('runs with no browser: no window, no document', async () => {
    expect(typeof window).toBe('undefined');
    expect(typeof document).toBe('undefined');
    const frame = await mount();
    frame();
    const m = frame();
    expect(m.drawn.filter((e) => e.type === 'row')).toHaveLength(1);
  });

  it('marks a notice and lets it leave "Needs action" with no document to focus in', async () => {
    const frame = await mount();
    frame().onMark(firstNotice(frame()));
    expect(mocks.mark).toHaveBeenCalledWith({ id: 'n1' });
    vi.advanceTimersByTime(5000);
    expect(() => frame()).not.toThrow();
  });

  it('marks all with no document to read the focus from', async () => {
    const frame = await mount();
    frame().onMarkAll();
    expect(mocks.mark).toHaveBeenCalledWith('all');
    vi.advanceTimersByTime(5000);
    expect(() => frame()).not.toThrow();
  });

  it('opens a notice by the router and marks it read', async () => {
    const frame = await mount();
    frame().onOpen(firstNotice(frame()));
    expect(mocks.push).toHaveBeenCalledWith('/clients/c1');
    expect(mocks.mark).toHaveBeenCalledWith({ id: 'n1' });
  });
});
