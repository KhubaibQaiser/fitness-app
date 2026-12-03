import AsyncStorage from '@react-native-async-storage/async-storage';
import { render, screen } from '@testing-library/react-native';
import { useTheme } from 'expo-router';
import { Appearance, Text } from 'react-native';
import { useTheme as useTokens } from 'tamagui';
import { storage, THEME_MODE_KEY, ThemeModeProvider } from '@gymos/platform';
import { floodlight, tamaguiConfig, TamaguiProvider } from '@gymos/ui';
import { NavigationTheme } from '..';

/**
 * The native bars follow the app's theme mode (#191): for Light, Dark and System (phone light and dark),
 * React Navigation gets a theme in the app's tokens and the status bar's style comes from the resolved
 * mode. The theme-mode provider and Tamagui's themes are real. root-layout-navigation-theme.test.tsx shows
 * the root layout puts its Stack under this. What neither can show: that UIKit draws the bars from the
 * theme. That is the device check.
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
 * Prints the theme React Navigation hands the native bars, and the app's accent beside it: the accent is
 * derived from the tenant's brand, so it has no fixed value to compare with.
 */
const NavigationThemeProbe = () => {
  const { dark, colors } = useTheme();
  const accent: unknown = useTokens().actionText?.val;
  return <Text testID="navigation-theme">{JSON.stringify({ dark, ...colors, accent })}</Text>;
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

      await render(
        <TamaguiProvider config={tamaguiConfig} defaultTheme="light">
          <ThemeModeProvider>
            <NavigationTheme>
              <NavigationThemeProbe />
            </NavigationTheme>
          </ThemeModeProvider>
        </TamaguiProvider>,
      );

      const theme = JSON.parse(
        String((await screen.findByTestId('navigation-theme')).props.children),
      ) as Record<string, unknown>;
      const tokens = floodlight.themes[mode];
      expect(typeof theme.accent).toBe('string');
      expect(theme).toMatchObject({
        dark: mode === 'dark',
        primary: theme.accent,
        background: tokens.bgCanvas,
        card: tokens.bgSurface,
        text: tokens.fgPrimary,
        border: tokens.borderSubtle,
      });
      expect(mockStatusBarStyle).toHaveBeenLastCalledWith(statusBar);
    },
  );
});
