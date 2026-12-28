import { useCallback, useLayoutEffect, useState } from 'react';
import {
  applyThemeToDocument,
  persistThemePreferenceCookie,
  resolveThemeMode,
  themePreferenceFromCookies,
  type ThemeModeState,
  type ThemePreference,
} from '../theme-mode';

const DARK_QUERY = '(prefers-color-scheme: dark)';

/**
 * Web: the preference comes from the cookie (none means System) and System follows `prefers-color-scheme`,
 * live. The first render is light for everyone, the same as the static shell's, so hydration matches while
 * components still render from the mode (ADR-0028 W1a, until W1b moves them to CSS). The head script has
 * already painted the stored mode on `<html>`; the layout effect below takes it before the next paint.
 */
export const useThemePreference = (): ThemeModeState => {
  const [preference, setPreference] = useState<ThemePreference>('system');
  const [prefersDark, setPrefersDark] = useState(false);

  useLayoutEffect(function readThemePreferenceAndWatchSystemScheme() {
    setPreference(themePreferenceFromCookies(document.cookie));
    const query = window.matchMedia(DARK_QUERY);
    setPrefersDark(query.matches);
    const onChange = (event: MediaQueryListEvent) => setPrefersDark(event.matches);
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, []);

  const mode = resolveThemeMode({ preference, prefersDark });

  useLayoutEffect(
    function syncDocumentTheme() {
      applyThemeToDocument(mode);
    },
    [mode],
  );

  const setMode = useCallback((next: ThemePreference) => {
    setPreference(next);
    persistThemePreferenceCookie(next);
  }, []);

  const toggle = useCallback(() => setMode(mode === 'light' ? 'dark' : 'light'), [mode, setMode]);

  return { mode, preference, setMode, toggle };
};
