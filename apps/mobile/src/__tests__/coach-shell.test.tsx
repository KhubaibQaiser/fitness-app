import { act, render, renderHook } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { Keyboard } from 'react-native';
import { releaseGdDockHold, setGdDockHold } from '@gymos/app/glass-deck/gd-dock-hold';
import CoachLayout from '../../app/(coach)/_layout';
import { useCoachDock } from '../coach-shell/use-coach-dock';

/**
 * Native S1, the Glass Deck shell on iPhone (shared 9.3 and 9.33 "On native", O409): the app's dock over Expo
 * Router's headless tabs, one stack per dock item, old screens on the canvas panel, the dock away with the
 * keyboard. Jest has no UIKit: the push, the edge swipe and the crossfade are the simulator run's.
 */

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual<object>('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

let mockPath = '/';
jest.mock('expo-router', () => ({ usePathname: () => mockPath }));

type Trigger = { name: string; href: string };
type RenderTab = (
  descriptor: { route: { key: string; name: string }; render: () => ReactNode },
  options: { isFocused: boolean; loaded: boolean },
) => ReactNode;
const mockTriggers: Trigger[] = [];
const mockSlot: { renderFn?: RenderTab } = {};
const mockTabs: { options?: unknown } = {};
const mockListStyle: unknown[] = [];
const mockSwitchTab = jest.fn();
jest.mock('expo-router/ui', () => ({
  Tabs: (props: { options?: unknown; children: ReactNode }) => {
    mockTabs.options = props.options;
    return props.children;
  },
  TabSlot: (props: { renderFn: RenderTab }) => {
    mockSlot.renderFn = props.renderFn;
    return null;
  },
  TabList: (props: { style: unknown; children: ReactNode }) => {
    mockListStyle.push(props.style);
    return props.children;
  },
  TabTrigger: (props: Trigger) => {
    mockTriggers.push(props);
    return null;
  },
  useTabTrigger: () => ({ switchTab: mockSwitchTab }),
}));

const mockDock = jest.fn((_props: object) => null);
jest.mock('../coach-shell/coach-dock', () => ({ CoachDock: (p: object) => mockDock(p) }));
jest.mock('@gymos/app/features/shell/gesture-root', () => ({
  GestureRoot: ({ children }: { children: ReactNode }) => children,
}));
jest.mock('@gymos/platform', () => ({
  ...jest.requireActual<object>('@gymos/platform'),
  GlassProvider: ({ children }: { children: ReactNode }) => children,
  GlassTarget: ({ children }: { children: ReactNode }) => children,
}));
jest.mock('@gymos/ui', () => ({
  ...jest.requireActual<object>('@gymos/ui'),
  GlassDeckSky: () => null,
}));

const renderShell = async (path: string) => {
  mockPath = path;
  mockTriggers.length = 0;
  mockListStyle.length = 0;
  mockDock.mockClear();
  await render(<CoachLayout />);
};

const tab = (name: string, isFocused: boolean) => {
  const element = mockSlot.renderFn?.(
    { route: { key: `${name}-key`, name }, render: () => null },
    { isFocused, loaded: true },
  );
  return element as { props: { focused: boolean; appear: boolean; panel: boolean } } | null;
};

describe('the coach shell (native S1)', () => {
  it('declares the five dock items as tabs, each on its own stack, the Inbox included', async () => {
    await renderShell('/');
    expect(mockTriggers).toEqual([
      { name: '(today)', href: '/' },
      { name: '(clients)', href: '/clients' },
      { name: '(inbox)', href: '/notifications' },
      { name: '(tools)', href: '/tools' },
      { name: '(account)', href: '/settings' },
    ]);
  });

  it('draws no system tab bar: the list is hidden and the app dock is mounted once', async () => {
    await renderShell('/');
    expect(mockListStyle).toEqual([{ display: 'none' }]);
    expect(mockDock).toHaveBeenCalledTimes(1);
  });

  it('returns to Today from another tab', async () => {
    await renderShell('/');
    expect(mockTabs.options).toEqual({ backBehavior: 'initialRoute' });
  });

  it('puts old screens on the canvas panel and Today on the sky', async () => {
    await renderShell('/');
    expect(tab('(today)', true)?.props.panel).toBe(false);
    for (const stack of ['(clients)', '(inbox)', '(tools)', '(account)'])
      expect(tab(stack, true)?.props.panel).toBe(true);
  });

  it('stands the first tab at once and fades every later one in', async () => {
    await renderShell('/clients/c1');
    expect(tab('(clients)', true)?.props.appear).toBe(false);
    expect(tab('(today)', true)?.props.appear).toBe(true);
  });

  it('mounts a tab only once it is opened', async () => {
    await renderShell('/');
    const unopened = mockSlot.renderFn?.(
      { route: { key: 'k', name: '(tools)' }, render: () => null },
      { isFocused: false, loaded: false },
    );
    expect(unopened).toBeNull();
  });
});

describe('the shell dock (native S1)', () => {
  type Listener = () => void;
  const listeners = new Map<string, Listener>();
  beforeEach(() => {
    listeners.clear();
    mockSwitchTab.mockClear();
    jest.spyOn(Keyboard, 'addListener').mockImplementation(((event: string, l: Listener) => {
      listeners.set(event, l);
      return { remove: () => listeners.delete(event) };
    }) as never);
    jest.spyOn(Keyboard, 'isVisible').mockReturnValue(false);
  });
  afterEach(async () => {
    await act(() => releaseGdDockHold());
    jest.restoreAllMocks();
  });

  it("marks the route's item current, a client's pages included", async () => {
    mockPath = '/clients/c1';
    const { result } = await renderHook(() => useCoachDock());
    expect(result.current.active).toBe('/clients');
  });

  it("switches to the item's own tab, so its stack is kept", async () => {
    mockPath = '/';
    const { result } = await renderHook(() => useCoachDock());
    await act(() => result.current.go('/notifications'));
    expect(mockSwitchTab).toHaveBeenCalledWith('(inbox)', {});
  });

  it('asks a screen with unsaved input first, and leaves only when it says so', async () => {
    mockPath = '/';
    let leave: (() => void) | undefined;
    setGdDockHold({ away: false, guard: (go) => ((leave = go), true) });
    const { result } = await renderHook(() => useCoachDock());
    await act(() => result.current.go('/tools'));
    expect(mockSwitchTab).not.toHaveBeenCalled();
    await act(() => leave?.());
    expect(mockSwitchTab).toHaveBeenCalledWith('(tools)', {});
  });

  it('goes away while the keyboard is open and comes back when it closes', async () => {
    mockPath = '/';
    const { result } = await renderHook(() => useCoachDock());
    expect(result.current.away).toBe(false);
    await act(() => listeners.get('keyboardWillShow')?.());
    expect(result.current.away).toBe(true);
    await act(() => listeners.get('keyboardWillHide')?.());
    expect(result.current.away).toBe(false);
  });

  it('goes away while a form holds it', async () => {
    mockPath = '/';
    setGdDockHold({ away: true, guard: null });
    const { result } = await renderHook(() => useCoachDock());
    expect(result.current.away).toBe(true);
  });
});
