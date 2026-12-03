import { DarkTheme, DefaultTheme } from 'expo-router';
import { useTheme } from 'tamagui';
import { useThemeMode } from '@gymos/platform';

/**
 * React Navigation's theme and the status bar style for the app's resolved mode (#191). Without a theme
 * React Navigation draws the native bars and their title ink light whatever the mode. Colours are the
 * app's tokens; a missing one throws.
 */
export const useNavigationTheme = () => {
  const { mode } = useThemeMode();
  const tokens = useTheme();
  const token = (name: string): string => {
    const value: unknown = tokens[name]?.val;
    if (typeof value !== 'string') throw new Error(`The theme has no ${name} for the native bars`);
    return value;
  };
  const base = mode === 'dark' ? DarkTheme : DefaultTheme;
  return {
    theme: {
      ...base,
      colors: {
        ...base.colors,
        primary: token('actionText'),
        background: token('bgCanvas'),
        card: token('bgSurface'),
        text: token('fgPrimary'),
        border: token('borderSubtle'),
      },
    },
    // The status bar's ink is the opposite of the page: light text on the dark mode.
    statusBarStyle: mode === 'dark' ? 'light' : 'dark',
  } as const;
};
