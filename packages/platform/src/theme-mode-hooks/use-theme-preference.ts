import { useCallback, useLayoutEffect, useState } from 'react';
import {
  applyThemeToDocument,
  persistSystemSchemeCookie,
  persistThemePreferenceCookie,
  resolveThemeMode,
  type ThemeMode,
  type ThemeModeState,
  type ThemePreference,
} from '../theme-mode';

const DARK_QUERY = '(prefers-color-scheme: dark)';

/**
 * Web: the preference comes from the cookie (SSR passes a forced mode; none means System) and System follows
 * `prefers-color-scheme`, live.
 */
export const useThemePreference = (
  initialMode?: ThemeMode,
  /** The OS mode from the first-paint script's hint cookie, if a previous load wrote it. */
  systemScheme?: ThemeMode,
): ThemeModeState => {
  const [preference, setPreference] = useState<ThemePreference>(initialMode ?? 'system');
  // SSR can't see the OS, so SSR and the first client render both start from the hint. If the OS changed
  // since that hint, the server's paint shows the old mode until the effect below corrects it on hydration.
  const [prefersDark, setPrefersDark] = useState(systemScheme === 'dark');

  useLayoutEffect(() => {
    const query = window.matchMedia(DARK_QUERY);
    setPrefersDark(query.matches);
    const onChange = (event: MediaQueryListEvent) => {
      setPrefersDark(event.matches);
      persistSystemSchemeCookie(event.matches ? 'dark' : 'light');
    };
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, []);

  const mode = resolveThemeMode({ preference, prefersDark });

  useLayoutEffect(() => {
    applyThemeToDocument(mode);
  }, [mode]);

  const setMode = useCallback((next: ThemePreference) => {
    setPreference(next);
    persistThemePreferenceCookie(next);
  }, []);

  const toggle = useCallback(() => setMode(mode === 'light' ? 'dark' : 'light'), [mode, setMode]);

  return { mode, preference, setMode, toggle };
};
