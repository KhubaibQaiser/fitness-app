import { useCallback, useState } from 'react';
import { useColorScheme } from 'react-native';
import { storage } from '../storage';
import {
  parseThemePreference,
  resolveThemeMode,
  THEME_MODE_KEY,
  type ThemeMode,
  type ThemeModeState,
  type ThemePreference,
} from '../theme-mode';

/** Native: the preference is in app storage (none means System), and System follows the OS appearance, live. */
export const useThemePreference = (
  /** Web-only cookie seed; ignored on native. */
  _initialMode?: ThemeMode,
): ThemeModeState => {
  const [preference, setPreference] = useState<ThemePreference>(() =>
    parseThemePreference(storage.getItem(THEME_MODE_KEY)),
  );
  const mode = resolveThemeMode({ preference, prefersDark: useColorScheme() === 'dark' });

  const setMode = useCallback((next: ThemePreference) => {
    setPreference(next);
    storage.setItem(THEME_MODE_KEY, next);
  }, []);

  const toggle = useCallback(() => setMode(mode === 'light' ? 'dark' : 'light'), [mode, setMode]);

  return { mode, preference, setMode, toggle };
};
