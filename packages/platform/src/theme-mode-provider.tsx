'use client';

import { createContext, useContext, type ReactNode } from 'react';
import { Theme } from 'tamagui';
import type { ThemeMode, ThemeModeState } from './theme-mode';
import { useThemePreference } from './theme-mode-hooks/use-theme-preference';

export type { ThemeMode, ThemePreference } from './theme-mode';

const ThemeModeContext = createContext<ThemeModeState | null>(null);

/**
 * Theme preference: System (the default), Light or Dark, stored in a cookie on web and in app storage on
 * native. Wraps Tamagui `Theme` so `$token` colors follow it, and follows the OS while it is System.
 */
export const ThemeModeProvider = ({
  children,
  initialMode,
  systemScheme,
}: {
  children: ReactNode;
  /** Web: the forced mode from the cookie, if any. Ignored on native. */
  initialMode?: ThemeMode | undefined;
  /** Web: the OS mode from the first-paint script's hint cookie, if any. Ignored on native. */
  systemScheme?: ThemeMode | undefined;
}) => {
  const value = useThemePreference(initialMode, systemScheme);
  return (
    <ThemeModeContext.Provider value={value}>
      <Theme name={value.mode}>{children}</Theme>
    </ThemeModeContext.Provider>
  );
};

export const useThemeMode = (): ThemeModeState => {
  const ctx = useContext(ThemeModeContext);
  if (ctx === null) {
    throw new Error('useThemeMode must be used within ThemeModeProvider');
  }
  return ctx;
};
