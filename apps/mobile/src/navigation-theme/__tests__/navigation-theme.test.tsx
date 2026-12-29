import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { useTheme } from 'expo-router';
import { Appearance, Pressable, Text } from 'react-native';
import { useTheme as useTokens } from 'tamagui';
import { storage, THEME_MODE_KEY, ThemeModeProvider, useThemeMode } from '@gymos/platform';
import { floodlight, tamaguiConfig, TamaguiProvider } from '@gymos/ui';
import { NavigationTheme } from '../navigation-theme';

/**
 * The native bars follow the app's theme mode (#191): for Light, Dark and System (phone light and dark),
 * React Navigation gets a theme in the app's tokens, and the status bar's style comes from the resolved
 * mode, both for the StatusBar and for the child (the root layout hands it to its Stack's screens, which
 * is what iOS reads). The theme-mode provider and Tamagui's themes are real.
 * root-layout-navigation-theme.test.tsx shows the root layout puts its Stack under this. What neither can
 * show: that UIKit draws the bars and the status bar text from these. That is the device check.
 */

let mockScheme: 'light' | 'dark' = 'light';
const mockStatusBarStyle = jest.fn();

jest.mock('react-native/Libraries/Utilities/useColorScheme', () => ({
  __esModule: true,
  default: () => mockScheme,
}));
jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual<object>('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('expo-status-bar', () => ({
  StatusBar: ({ style }: { style: string }) => {
    mockStatusBarStyle(style);
    return null;
  },
}));

/**
 * Prints the theme React Navigation hands the native bars, the style the child was given, and the app's
 * accent beside them: the accent is derived from the tenant's brand, so it has no fixed value to compare with.
 */
const NavigationThemeProbe = ({ statusBarStyle }: { statusBarStyle: string }) => {
  const { dark, colors } = useTheme();
  const accent: unknown = useTokens().actionText?.val;
  const { setMode } = useThemeMode();
  return (
    <>
      <Text testID="navigation-theme">
        {JSON.stringify({ dark, ...colors, accent, statusBarStyle })}
      </Text>
      <Pressable accessibilityRole="button" onPress={() => setMode('dark')}>
        <Text>Set dark mode</Text>
      </Pressable>
      <Pressable accessibilityRole="button" onPress={() => setMode('light')}>
        <Text>Set light mode</Text>
      </Pressable>
    </>
  );
};

const renderProbe = () =>
  render(
    <TamaguiProvider config={tamaguiConfig} defaultTheme="light">
      <ThemeModeProvider>
        <NavigationTheme>
          {(statusBarStyle) => <NavigationThemeProbe statusBarStyle={statusBarStyle} />}
        </NavigationTheme>
      </ThemeModeProvider>
    </TamaguiProvider>,
  );

const readProbe = async () => {
  const probe = await screen.findByTestId('navigation-theme');
  const theme: unknown = JSON.parse(String(probe.props.children));
  if (typeof theme !== 'object' || theme === null || Array.isArray(theme) || !('accent' in theme)) {
    throw new Error('Expected a navigation theme object with an accent');
  }
  return theme;
};

beforeEach(async () => {
  mockStatusBarStyle.mockClear();
  jest.spyOn(Appearance, 'setColorScheme').mockImplementation(() => undefined);
  await AsyncStorage.clear();
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('navigation theme', () => {
  it.each([
    { preference: 'light', phone: 'dark', mode: 'light', statusBar: 'dark' },
    { preference: 'dark', phone: 'light', mode: 'dark', statusBar: 'light' },
    { preference: 'system', phone: 'light', mode: 'light', statusBar: 'dark' },
    { preference: 'system', phone: 'dark', mode: 'dark', statusBar: 'light' },
  ] as const)(
    '$preference on a $phone phone: the $mode tokens and $statusBar status bar text',
    async ({ preference, phone, mode, statusBar }) => {
      mockScheme = phone;
      storage.setItem(THEME_MODE_KEY, preference);

      await renderProbe();

      const theme = await readProbe();
      const tokens = floodlight.themes[mode];
      expect(typeof theme.accent).toBe('string');
      expect(theme).toMatchObject({
        dark: mode === 'dark',
        primary: theme.accent,
        background: tokens.bgCanvas,
        card: tokens.bgSurface,
        text: tokens.fgPrimary,
        border: tokens.borderSubtle,
        statusBarStyle: statusBar,
      });
      expect(mockStatusBarStyle).toHaveBeenLastCalledWith(statusBar);
    },
  );

  it('a live change of the preference changes the style the child is given, against the phone', async () => {
    mockScheme = 'light';
    storage.setItem(THEME_MODE_KEY, 'light');
    await renderProbe();
    expect(await readProbe()).toMatchObject({ statusBarStyle: 'dark' });

    await fireEvent.press(screen.getByRole('button', { name: 'Set dark mode' }));
    expect(await readProbe()).toMatchObject({ statusBarStyle: 'light' });
    expect(mockStatusBarStyle).toHaveBeenLastCalledWith('light');

    await fireEvent.press(screen.getByRole('button', { name: 'Set light mode' }));
    expect(await readProbe()).toMatchObject({ statusBarStyle: 'dark' });
  });
});
