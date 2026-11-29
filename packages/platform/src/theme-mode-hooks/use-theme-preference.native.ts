import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useRef, useState } from 'react';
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
  /** Web-only cookie seeds; ignored on native. */
  _initialMode?: ThemeMode,
  _systemScheme?: ThemeMode,
): ThemeModeState => {
  const [preference, setPreference] = useState<ThemePreference>(() =>
    parseThemePreference(storage.getItem(THEME_MODE_KEY)),
  );
  const chosen = useRef(false);
  const mode = resolveThemeMode({ preference, prefersDark: useColorScheme() === 'dark' });

  // A cold start renders before app/_layout.tsx hydrates the storage mirror, so read the stored choice
  // itself, unless the user has chosen since.
  useEffect(() => {
    let active = true;
    void AsyncStorage.getItem(THEME_MODE_KEY)
      .then((stored) => {
        if (active && !chosen.current) setPreference(parseThemePreference(stored));
      })
      .catch((error: unknown) => {
        // Keeping the current preference is a real recovery: the app still works and the user can choose again.
        console.warn(
          'Theme preference: reading the stored choice failed; keeping the current one',
          error,
        );
      });
    return () => {
      active = false;
    };
  }, []);

  const setMode = useCallback((next: ThemePreference) => {
    chosen.current = true;
    setPreference(next);
    storage.setItem(THEME_MODE_KEY, next);
  }, []);

  const toggle = useCallback(() => setMode(mode === 'light' ? 'dark' : 'light'), [mode, setMode]);

  return { mode, preference, setMode, toggle };
};
