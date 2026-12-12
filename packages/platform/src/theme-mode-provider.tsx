'use client';

import { createContext, useContext, type ReactNode } from 'react';
import { Theme } from 'tamagui';
import { isWeb } from './is-web';
import type { ThemeMode, ThemeModeState } from './theme-mode';
import { useThemePreference } from './theme-mode-hooks/use-theme-preference';

export type { ThemeMode, ThemePreference } from './theme-mode';

const ThemeModeContext = createContext<ThemeModeState | null>(null);

/**
 * Theme preference: System (the default), Light or Dark, stored in a cookie on web and in app storage on
 * native, following the OS while it is System. Native wraps Tamagui `Theme` so `$token` colours follow it.
 * Web draws no theme element: the mode goes to Tamagui's root theme, whose class sits on `<html>` (ADR-0028
 * W1a), so pass `children` as a function of the mode and give it to `TamaguiProvider`'s `defaultTheme`.
 */
export const ThemeModeProvider = ({
  children,
}: {
  children: ReactNode | ((mode: ThemeMode) => ReactNode);
}) => {
  const value = useThemePreference();
  const content = typeof children === 'function' ? children(value.mode) : children;
  return (
    <ThemeModeContext.Provider value={value}>
      {isWeb ? content : <Theme name={value.mode}>{content}</Theme>}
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
