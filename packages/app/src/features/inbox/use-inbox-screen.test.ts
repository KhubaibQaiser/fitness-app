import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { commit, render, resetRuntime, unmount } from '../../glass-deck/fake-react-test-runtime';

const mocks = vi.hoisted(() => ({ online: true, search: '', replace: vi.fn() }));

vi.mock('solito/navigation', () => ({
  usePathname: () => '/notifications',
  useSearchParams: () => new URLSearchParams(mocks.search),
}));

vi.mock('react', async () => ({
  ...(await import('../../glass-deck/fake-react-test-runtime')).fakeReact,
  useSyncExternalStore: (_subscribe: unknown, get: () => unknown) => get(),
}));
vi.mock('react-native', () => ({
  View: 'View',
  useWindowDimensions: () => ({ width: 390, height: 844 }),
}));
vi.mock('tamagui', () => ({ View: 'Box' }));
vi.mock('@tanstack/react-query', () => ({
  onlineManager: { subscribe: () => () => undefined, isOnline: () => mocks.online },
}));
vi.mock('@gymos/platform', () => ({
  useGlassAccessibility: () => ({}),
  useSafeAreaInsets: () => ({ top: 0, bottom: 0 }),
}));
vi.mock('@gymos/ui', () => ({
  GD_LIST: { hold: { arrowKey: 4000 }, touchPressDelayMs: 70 },
  gdPlatePinned: (y: number, titleHeight: number) => y >= titleHeight,
  gdPlateShadowWith: () => undefined,
  glassDeckLook: () => ({}),
  useGdColors: () => ({}),
  useReducedMotion: () => false,
}));
vi.mock('../../api', () => ({
  useMarkNotices: () => ({ mutate: () => undefined }),
  useNotifications: () => ({ data: { items: [] }, isError: false, fetchStatus: 'idle' }),
  usePulse: () => ({ isError: false, data: undefined }),
}));
vi.mock('../../glass-deck/gd-page-note-box', () => ({ gdPageNoteBox: () => ({}) }));
vi.mock('../../glass-deck/use-gd-sidebar-compact', () => ({ useGdContentStart: () => 0 }));
vi.mock('../shell/route-map', () => ({ oneHrefPerRoute: () => [] }));
vi.mock('../shell/use-app-router', () => ({ useAppRouter: () => ({ push: () => undefined }) }));
vi.mock('../shell/use-route-prefetch', () => ({ useRoutePrefetch: () => undefined }));
vi.mock('./inbox-layout', () => ({
  inboxLayout: () => ({ list: 'phone', bp: 'phone', headHeight: 52, offlineGap: 12, start: 16 }),
  inboxPlateSizing: () => ({}),
}));
vi.mock('./use-inbox-keys', () => ({ useInboxKeys: () => undefined }));
vi.mock('./use-inbox-motion', () => ({ useInboxMotion: () => ({ box: () => null }) }));
vi.mock('../../glass-deck/gd-offline-fold', () => ({ GdOfflineFold: 'OfflineFold' }));
vi.mock('../../glass-deck/gd-screen-scroll/gd-screen-scroll', () => ({
  GdScreenScroll: 'ScreenScroll',
}));
vi.mock('./components/inbox-end', () => ({ InboxEnd: 'End' }));
vi.mock('./components/inbox-head', () => ({ InboxHead: 'Head' }));
vi.mock('./components/inbox-note', () => ({ InboxNote: 'Note' }));
vi.mock('./components/inbox-plate', () => ({ InboxPlate: 'Plate' }));
vi.mock('./components/inbox-tray', () => ({ InboxTray: 'Tray' }));
vi.mock('./inbox-web-css', () => ({
  INBOX_CLASS: 'ibx',
  INBOX_STYLE_HREF: 'ibx',
  inboxWebCss: () => '',
}));

const { useInboxScreen } = await import('./use-inbox-screen');
const { InboxColumn } = await import('./components/inbox-column');

type El = { type: unknown; props: Record<string, unknown> };
const find = (node: unknown, type: string): El | undefined => {
  if (Array.isArray(node)) return node.map((n) => find(n, type)).find((hit) => hit !== undefined);
  if (typeof node !== 'object' || node === null) return undefined;
  const el = node as El;
  return el.type === type ? el : find(el.props.children, type);
};
const frame = () => {
  const m = render(() => useInboxScreen());
  commit();
  return m;
};
const lineIs = (height: number) => {
  const fold = find(InboxColumn({ m: frame() }), 'OfflineFold');
  (fold?.props.onHeight as (height: number) => void)(height);
};
const scrolledTo = (y: number) => {
  frame().onScroll({ nativeEvent: { contentOffset: { y } } } as never);
  return frame();
};

beforeEach(() => {
  resetRuntime();
  vi.stubGlobal('window', {
    location: { pathname: '/notifications', search: '' },
    history: { replaceState: mocks.replace },
  });
  mocks.search = '';
  vi.stubGlobal('requestAnimationFrame', () => 0);
  vi.stubGlobal('cancelAnimationFrame', () => undefined);
  mocks.online = true;
});
afterEach(() => {
  unmount();
  vi.unstubAllGlobals();
});

describe('the Inbox filter in the address (design.md 8.3, B34)', () => {
  it('opens on the filter the address asks for, and on "Needs action" otherwise', () => {
    mocks.search = 'show=all';
    expect(frame().filter).toBe('all');
    unmount();
    resetRuntime();
    mocks.search = 'show=nope';
    expect(frame().filter).toBe('action');
  });

  it('puts a chosen filter in the address in place', () => {
    frame().onChip('all');
    expect(frame().filter).toBe('all');
    expect(mocks.replace).toHaveBeenLastCalledWith(null, '', '/notifications?show=all');
  });
});

describe('the Inbox with its offline line above the plate', () => {
  it.each([36, 96])('pins the plate only once a line of %s px has scrolled away', (height) => {
    mocks.online = false;
    lineIs(height);
    expect(scrolledTo(52 + height - 1).pinned).toBe(false);
    expect(scrolledTo(52 + height).pinned).toBe(true);
  });

  it('goes back to right under the line when another chip is chosen', () => {
    mocks.online = false;
    lineIs(96);
    const scrollTo = vi.fn();
    const m = scrolledTo(500);
    (m.refs.scroller as { current: unknown }).current = { scrollTo };
    m.onChip('all');
    expect(scrollTo).toHaveBeenCalledExactlyOnceWith({ y: 148, animated: false });
  });

  it('leaves no room for the line once the connection is back', () => {
    mocks.online = false;
    lineIs(96);
    mocks.online = true;
    expect(scrolledTo(52).pinned).toBe(true);
  });
});
