import { useCallback, useLayoutEffect, useState } from 'react';
import {
  applyThemeToDocument,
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
export const useThemePreference = (initialMode?: ThemeMode): ThemeModeState => {
  const [preference, setPreference] = useState<ThemePreference>(initialMode ?? 'system');
  // SSR can't see the OS; the first-paint script already set the right class, and this syncs before paint.
  const [prefersDark, setPrefersDark] = useState(false);

  useLayoutEffect(() => {
    const query = window.matchMedia(DARK_QUERY);
    setPrefersDark(query.matches);
    const onChange = (event: MediaQueryListEvent) => setPrefersDark(event.matches);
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
