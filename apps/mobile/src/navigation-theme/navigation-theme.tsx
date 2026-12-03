import { ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { type ReactNode } from 'react';
import { useNavigationTheme } from './use-navigation-theme';

/** The native bars, their title ink and the status bar follow the app's mode. Render it inside MobileProviders. */
export const NavigationTheme = ({ children }: { children: ReactNode }) => {
  const { theme, statusBarStyle } = useNavigationTheme();
  return (
    <ThemeProvider value={theme}>
      <StatusBar style={statusBarStyle} />
      {children}
    </ThemeProvider>
  );
};
