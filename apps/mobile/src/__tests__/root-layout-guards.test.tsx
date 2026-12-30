import { Slot } from 'expo-router';
import { act, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import { type ReactNode } from 'react';
import { Text } from 'react-native';
import { setSessionPresence } from '@gymos/app/features/shell/session-presence';
import RootLayout from '../../app/_layout';

// Expo Router 58 turns a failed Stack.Protected guard into a redirect. These cover the three
// moments the coach guard fails: a signed-out launch, a signed-in launch before the session
// hydrates, and sign-out from a coach screen.

let mockStoredSession = false;
const mockHideAsync = jest.fn(() => Promise.resolve(true));
// The splash waits on the font gate and the tenant's brand; each test decides when each one settles.
type MockGate = { awaited: boolean; settle: (settled: boolean) => void };
const mockGates: Record<'fonts' | 'brand', MockGate> = {
  fonts: { awaited: false, settle: () => undefined },
  brand: { awaited: false, settle: () => undefined },
};
const mockWait = (gate: MockGate) =>
  new Promise<boolean>((resolve) => {
    gate.awaited = true;
    gate.settle = resolve;
  });

jest.mock('react-native-gesture-handler', () => ({}));
// The orientation rule's module pulls the whole kit; the root layout applies it on Android only.
jest.mock('@gymos/app/features/shell/shell-layout', () => ({ locksPortrait: () => true }));
jest.mock('expo-splash-screen', () => ({
  preventAutoHideAsync: () => Promise.resolve(true),
  hideAsync: () => mockHideAsync(),
}));
jest.mock('../use-font-gate', () => ({
  fontsSettled: () => mockWait(mockGates.fonts),
}));
jest.mock('@gymos/app/provider/use-tenant-brand', () => ({
  brandSettled: () => mockWait(mockGates.brand),
}));
jest.mock('@gymos/platform', () => {
  const values = new Map<string, string>();
  return {
    hydrateStorage: () => Promise.resolve(),
    storage: {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => {
        values.set(key, value);
      },
      removeItem: (key: string) => {
        values.delete(key);
      },
      keys: () => [...values.keys()],
    },
  };
});
jest.mock('../configure-mobile-api', () => ({
  configureMobileApiClient: () => undefined,
  hasStoredMobileSession: () => Promise.resolve(mockStoredSession),
}));
let mockLaunchPath: string | null = null;
jest.mock('../expo-go-launch-path', () => ({
  expoGoLaunchPath: () => Promise.resolve(mockLaunchPath),
}));
jest.mock('../mobile-providers', () => ({
  MobileProviders: ({ children }: { children: ReactNode }) => children,
}));
// It reads the theme mode from the providers mocked away above; navigation-theme.test.tsx covers it.
jest.mock('../navigation-theme/navigation-theme', () => ({
  NavigationTheme: ({ children }: { children: (statusBarStyle: 'dark') => ReactNode }) =>
    children('dark'),
}));

const routes = {
  _layout: RootLayout,
  '(coach)/_layout': () => <Slot />,
  '(coach)/index': () => <Text>Home</Text>,
  '(coach)/clients': () => <Text>Clients</Text>,
  'dev/today': () => <Text>Fixture</Text>,
  '(auth)/_layout': () => <Slot />,
  '(auth)/login': () => <Text>Sign in</Text>,
  '+not-found': () => <Text>Not found</Text>,
};

describe('root layout session guards', () => {
  // beforeEach, not afterEach: the previous tree is unmounted by then, so no update lands outside act.
  beforeEach(() => {
    mockStoredSession = false;
    mockLaunchPath = null;
    setSessionPresence(false);
    mockHideAsync.mockClear();
    mockGates.fonts.awaited = false;
    mockGates.brand.awaited = false;
  });

  it.each([
    ['fonts', 'brand'],
    ['brand', 'fonts'],
  ] as const)('keeps the splash up until both settle: %s first, then %s', async (first, second) => {
    await renderRouter(routes, { initialUrl: '/' });
    await waitFor(() => {
      expect(mockGates.fonts.awaited).toBe(true);
      expect(mockGates.brand.awaited).toBe(true);
    });
    expect(mockHideAsync).not.toHaveBeenCalled();

    await act(async () => {
      mockGates[first].settle(true);
      // The boot runs on microtasks only (timers are fake here): flush well past its few awaits.
      for (let tick = 0; tick < 20; tick += 1) await Promise.resolve();
    });
    expect(mockHideAsync).not.toHaveBeenCalled();

    await act(() => {
      mockGates[second].settle(true);
    });
    await waitFor(() => expect(mockHideAsync).toHaveBeenCalledTimes(1));
  });

  it('opens Sign in on a signed-out launch', async () => {
    await renderRouter(routes, { initialUrl: '/' });

    expect(await screen.findByText('Sign in')).toBeTruthy();
  });

  it('opens Home on a signed-in launch once the session hydrates', async () => {
    mockStoredSession = true;

    await renderRouter(routes, { initialUrl: '/' });

    expect(await screen.findByText('Home')).toBeTruthy();
  });

  // Expo Go gives Expo Router no launch URL on iOS, so the layout opens the link once the guard has settled.
  const settleSplash = () =>
    act(() => {
      mockGates.fonts.settle(true);
      mockGates.brand.settle(true);
    });

  it('opens an Expo Go launch link once the session hydrates, past the signed-out first frame', async () => {
    mockStoredSession = true;
    mockLaunchPath = '/clients';
    await renderRouter(routes, { initialUrl: '/' });
    await waitFor(() => expect(mockGates.brand.awaited).toBe(true));
    await settleSplash();

    expect(await screen.findByText('Clients')).toBeTruthy();
  });

  it('opens the dev fixture route from an Expo Go launch link without a session', async () => {
    mockLaunchPath = '/dev/today?fixture=populated';
    await renderRouter(routes, { initialUrl: '/' });
    await waitFor(() => expect(mockGates.brand.awaited).toBe(true));
    await settleSplash();

    expect(await screen.findByText('Fixture')).toBeTruthy();
  });

  it('keeps a signed-out Expo Go launch link to a coach screen on Sign in', async () => {
    mockLaunchPath = '/clients';
    await renderRouter(routes, { initialUrl: '/' });
    await waitFor(() => expect(mockGates.brand.awaited).toBe(true));
    await settleSplash();

    expect(await screen.findByText('Sign in')).toBeTruthy();
    expect(screen.queryByText('Clients')).toBeNull();
  });

  it('returns to Sign in when the session ends on a coach screen', async () => {
    mockStoredSession = true;
    setSessionPresence(true);
    await renderRouter(routes, { initialUrl: '/' });
    expect(await screen.findByText('Home')).toBeTruthy();

    mockStoredSession = false;
    await act(() => {
      setSessionPresence(false);
    });

    expect(await screen.findByText('Sign in')).toBeTruthy();
  });
});
