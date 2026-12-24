import { Slot, useTheme } from 'expo-router';
import { renderRouter, screen } from 'expo-router/testing-library';
import { type ReactNode } from 'react';
import { Text } from 'react-native';
import RootLayout from '../../../app/_layout';

/**
 * The root layout puts its Stack under the navigation theme (#191), so a screen in the Stack reads the
 * app's mode and tokens where React Navigation's light default used to be. The mode and the tokens are
 * stand-ins here (the kit can't load beside Expo Router's test renderer); navigation-theme.test.tsx
 * covers the real ones.
 */

const mockStatusBarStyle = jest.fn();

jest.mock('react-native-gesture-handler', () => ({}));
// The orientation rule's module pulls the whole kit; the root layout applies it on Android only.
jest.mock('@gymos/app/features/shell/shell-layout', () => ({ locksPortrait: () => true }));
jest.mock('expo-splash-screen', () => ({
  preventAutoHideAsync: () => Promise.resolve(true),
  hideAsync: () => Promise.resolve(true),
}));
jest.mock('expo-status-bar', () => ({
  StatusBar: ({ style }: { style: string }) => {
    mockStatusBarStyle(style);
    return null;
  },
}));
jest.mock('../../use-font-gate', () => ({ fontsSettled: () => Promise.resolve(true) }));
jest.mock('@gymos/app/provider/use-tenant-brand', () => ({
  brandSettled: () => Promise.resolve(true),
}));
jest.mock('@gymos/platform', () => ({
  hydrateStorage: () => Promise.resolve(),
  storage: {
    getItem: () => null,
    setItem: () => undefined,
    removeItem: () => undefined,
    keys: () => [],
  },
  useThemeMode: () => ({ mode: 'dark' }),
}));
jest.mock('tamagui', () => ({
  useTheme: () => ({
    actionText: { val: 'action-text' },
    bgCanvas: { val: 'bg-canvas' },
    bgSurface: { val: 'bg-surface' },
    fgPrimary: { val: 'fg-primary' },
    borderSubtle: { val: 'border-subtle' },
  }),
}));
jest.mock('../../configure-mobile-api', () => ({
  configureMobileApiClient: () => undefined,
  hasStoredMobileSession: () => Promise.resolve(false),
}));
jest.mock('../../mobile-providers', () => ({
  MobileProviders: ({ children }: { children: ReactNode }) => children,
}));

const NavigationThemeProbe = () => {
  const { dark, colors } = useTheme();
  return <Text testID="navigation-theme">{JSON.stringify({ dark, ...colors })}</Text>;
};

const routes = {
  _layout: RootLayout,
  '(coach)/_layout': () => <Slot />,
  '(coach)/index': () => <Text>Home</Text>,
  '(auth)/_layout': () => <Slot />,
  '(auth)/login': NavigationThemeProbe,
  '+not-found': () => <Text>Not found</Text>,
};

describe('root layout', () => {
  // On iOS the top native screen answers UIKit for the status bar; with no style of its own it answers
  // from the phone's appearance. So the root Stack's screen must carry the app's (the stand-in mode is dark).
  it("gives its Stack's screen the status bar style of the app's mode", async () => {
    await renderRouter(routes, { initialUrl: '/' });

    await screen.findByTestId('navigation-theme');
    expect(JSON.stringify(screen.toJSON())).toContain('"statusBarStyle":"light"');
  });

  it("gives its Stack the app's navigation theme and sets the status bar from the mode", async () => {
    await renderRouter(routes, { initialUrl: '/' });

    const theme: unknown = JSON.parse(
      String((await screen.findByTestId('navigation-theme')).props.children),
    );
    expect(theme).toMatchObject({
      dark: true,
      primary: 'action-text',
      background: 'bg-canvas',
      card: 'bg-surface',
      text: 'fg-primary',
      border: 'border-subtle',
    });
    expect(mockStatusBarStyle).toHaveBeenLastCalledWith('light');
  });
});
