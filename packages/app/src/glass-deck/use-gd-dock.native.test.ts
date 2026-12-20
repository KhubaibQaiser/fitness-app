import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { commit, render, resetRuntime, unmount } from './fake-react-test-runtime';

const mocks = vi.hoisted(() => {
  const pulse: {
    isError: boolean;
    data: { pulse: { unreadCount: number } } | undefined;
  } = { isError: false, data: undefined };
  return { pulse };
});

vi.mock('react', async () => (await import('./fake-react-test-runtime')).fakeReact);
vi.mock('react-native', () => ({ useWindowDimensions: () => ({ width: 390, height: 844 }) }));
vi.mock('@gymos/platform', () => ({ useSafeAreaInsets: () => ({ bottom: 34 }) }));
// The real badge words (shared 9.3), without the kit's React Native parts.
vi.mock('@gymos/ui', async () => {
  const { gdDockBadge, gdInboxName } = await import('../../../ui/src/glass-deck/gd-controls-spec');
  return {
    GD_COMPACT_MIN_PX: 1024,
    GD_DOCK: { sidebar: { compactWidth: 72 } },
    gdDockEntranceFrom: () => 'bottom',
    gdDockPlace: () => ({ layout: 'phone' }),
    gdDockBadge,
    gdInboxName,
    useGdColors: () => ({}),
    useReducedMotion: () => false,
  };
});
vi.mock('../api', () => ({ usePulse: () => mocks.pulse }));
vi.mock('./gd-dock-hold', () => ({ useGdDockAway: () => false }));
vi.mock('./use-gd-sidebar-compact', () => ({
  useGdSidebarCompact: () => ({ compact: false, moved: false }),
}));
// Metro takes the `.native` file over the plain one (React Native's platform-specific extensions,
// https://reactnative.dev/docs/platform-specific-code#platform-specific-extensions); Vitest does not.
vi.mock('./use-gd-sidebar', () => import('./use-gd-sidebar.native'));

beforeEach(() => {
  resetRuntime();
  mocks.pulse.isError = false;
  mocks.pulse.data = undefined;
});
afterEach(() => unmount());

const inbox = async () => {
  const { useGdDock } = await import('./use-gd-dock');
  const dock = render(() => useGdDock());
  commit();
  const item = dock.items.find((i) => i.id === '/notifications');
  if (item === undefined) throw new Error('the dock has no Inbox item');
  return item;
};

describe('the dock count on native (shared 9.3, O430)', () => {
  it('shows the unread count once the pulse has it', async () => {
    mocks.pulse.data = { pulse: { unreadCount: 3 } };
    expect((await inbox()).badge).toBe('3');
  });

  it('shows no count while the pulse is pending', async () => {
    expect((await inbox()).badge).toBeNull();
  });

  it('shows no count when the pulse failed, even with an old answer in the cache', async () => {
    mocks.pulse.isError = true;
    mocks.pulse.data = { pulse: { unreadCount: 3 } };
    expect((await inbox()).badge).toBeNull();
  });
});
