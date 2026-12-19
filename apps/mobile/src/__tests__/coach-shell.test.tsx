import { act, render, renderHook } from '@testing-library/react-native';
import { TabActions } from 'expo-router/react-navigation';
import type { ReactNode } from 'react';
import { Keyboard } from 'react-native';
import { releaseGdDockHold, setGdDockHold } from '@gymos/app/glass-deck/gd-dock-hold';
import CoachLayout from '../../app/(coach)/_layout';
import { coachTabJump } from '../coach-shell/coach-tab-jump';
import { useCoachDock } from '../coach-shell/use-coach-dock';

/**
 * Native S1, the Glass Deck shell on iPhone (shared 9.3 and 9.33 "On native", O409, O419): the app's dock over
 * Apple's tab controller with its bar hidden, one stack per dock item, old screens on the canvas panel, the dock
 * away with the keyboard. Jest has no UIKit: the push, the edge swipe and the task sheets are the simulator run's.
 */

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual<object>('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

let mockPath = '/';
const mockDispatch = jest.fn((_action: unknown) => undefined);
// Expo Router's root slot wraps the app's routes, as on the device.
const ROOT = {
  key: 'root',
  routes: [
    {
      name: '__root',
      state: {
        key: 'slot',
        routes: [{ name: '(coach)', state: { key: 'tabs-1', type: 'tab', routes: [] } }],
      },
    },
  ],
};
jest.mock('expo-router', () => ({
  usePathname: () => mockPath,
  useNavigationContainerRef: () => ({
    dispatch: (action: unknown) => {
      mockDispatch(action);
    },
    getRootState: () => ROOT,
  }),
}));

type TabsProps = { hidden?: boolean; children: ReactNode };
const mockTriggers: string[] = [];
const mockTabs: Omit<TabsProps, 'children'>[] = [];
jest.mock('expo-router/native-tabs', () => {
  const Trigger = (props: { name: string }) => {
    mockTriggers.push(props.name);
    return null;
  };
  const NativeTabs = Object.assign(
    ({ children, ...props }: TabsProps) => {
      mockTabs.push(props);
      return children;
    },
    { Trigger },
  );
  return { NativeTabs };
});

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

const renderShell = async () => {
  mockTriggers.length = 0;
  mockTabs.length = 0;
  mockDock.mockClear();
  await render(<CoachLayout />);
};

describe('the coach shell (native S1)', () => {
  it('declares the five dock items as tabs, each on its own stack, the Inbox included', async () => {
    await renderShell();
    expect(mockTriggers).toEqual(['(today)', '(clients)', '(inbox)', '(tools)', '(account)']);
  });

  it("hides the system tab bar for good and mounts the app's dock once", async () => {
    await renderShell();
    expect(mockTabs.at(-1)).toMatchObject({ hidden: true, disableHiddenAnimation: true });
    expect(mockDock).toHaveBeenCalledTimes(1);
  });

  it('has no back behaviour between tabs: the Inbox has no back button (O420)', async () => {
    await renderShell();
    expect(mockTabs.at(-1)).not.toHaveProperty('backBehavior');
  });

  it('leaves the tab controller to the system: no unstable props (O421)', async () => {
    await renderShell();
    expect(mockTabs.at(-1)).not.toHaveProperty('unstable_nativeProps');
  });
});

describe('the shell dock (native S1)', () => {
  type Listener = () => void;
  const listeners = new Map<string, Listener>();
  beforeEach(() => {
    listeners.clear();
    mockDispatch.mockClear();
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

  it("jumps to the item's own tab, so that tab's stack is kept (O419)", async () => {
    mockPath = '/';
    const { result } = await renderHook(() => useCoachDock());
    await act(() => result.current.go('/notifications'));
    // Strict: the library's action carries `payload.params: undefined`, which a hand-written one lacks.
    expect(mockDispatch.mock.calls[0]?.[0]).toStrictEqual({
      ...TabActions.jumpTo('(inbox)'),
      target: 'tabs-1',
    });
  });

  it('fails loudly when the shell has no tabs to jump in', () => {
    expect(() => coachTabJump({ key: 'root', routes: [{ name: '(auth)' }] }, '/tools')).toThrow(
      'The coach tabs are not mounted',
    );
  });

  it('asks a screen with unsaved input first, and leaves only when it says so', async () => {
    mockPath = '/';
    let leave: (() => void) | undefined;
    setGdDockHold({ away: false, guard: (go) => ((leave = go), true) });
    const { result } = await renderHook(() => useCoachDock());
    await act(() => result.current.go('/tools'));
    expect(mockDispatch).not.toHaveBeenCalled();
    await act(() => leave?.());
    expect(mockDispatch).toHaveBeenCalledWith(
      expect.objectContaining({ payload: { name: '(tools)' } }),
    );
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

  it.each(['/clients/c1/plan', '/clients/c1/check-in'])(
    'goes away on a task screen, pushed or a sheet (%s)',
    async (path) => {
      mockPath = path;
      const { result } = await renderHook(() => useCoachDock());
      expect(result.current.away).toBe(true);
    },
  );

  it('stays on a read screen', async () => {
    mockPath = '/clients/c1';
    const { result } = await renderHook(() => useCoachDock());
    expect(result.current.away).toBe(false);
  });

  it('goes away while a form holds it', async () => {
    mockPath = '/';
    setGdDockHold({ away: true, guard: null });
    const { result } = await renderHook(() => useCoachDock());
    expect(result.current.away).toBe(true);
  });
});
