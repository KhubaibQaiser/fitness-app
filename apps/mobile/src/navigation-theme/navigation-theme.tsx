import { ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { type ReactNode } from 'react';
import { useNavigationTheme } from './use-navigation-theme';

/**
 * The native bars, their title ink and the status bar follow the app's mode. Render it inside MobileProviders.
 * The child gets the status bar style for the root Stack's screens: on iOS the top native screen answers
 * UIKit, and with no style of its own it answers from the phone's appearance, not the app's. The StatusBar
 * here covers Android and React Native's own Modal.
 */
export const NavigationTheme = ({
  children,
}: {
  children: (statusBarStyle: 'light' | 'dark') => ReactNode;
}) => {
  const { theme, statusBarStyle } = useNavigationTheme();
  return (
    <ThemeProvider value={theme}>
      <StatusBar style={statusBarStyle} />
      {children(statusBarStyle)}
    </ThemeProvider>
  );
};
