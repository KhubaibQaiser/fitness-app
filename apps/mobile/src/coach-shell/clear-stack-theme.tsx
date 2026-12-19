import { ThemeProvider, useTheme } from 'expo-router';
import type { ReactNode } from 'react';

/**
 * The native stack paints the theme's background behind every screen; clear, it lets the tab's sky show around a
 * screen's own panel (the documented React Navigation theme knob, as Today's stack does).
 */
export const ClearStackTheme = ({ children }: { children: ReactNode }) => {
  const theme = useTheme();
  return (
    <ThemeProvider value={{ ...theme, colors: { ...theme.colors, background: 'transparent' } }}>
      {children}
    </ThemeProvider>
  );
};
