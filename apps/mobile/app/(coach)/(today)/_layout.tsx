import { Stack, ThemeProvider, useTheme } from 'expo-router';
import { routeTitle } from '@gymos/app/features/shell/route-map';
import { ScreenPath } from '@gymos/app/features/shell/screen-path';

export const unstable_settings = { initialRouteName: 'index' };

/**
 * Today's stack. Today is the Glass Deck screen: it draws its own header, shows no bar, and stands on the
 * shell's sky (O409), so its stack draws no canvas of its own: the native stack paints the theme's background
 * behind every screen, and here that background is clear.
 */
export default function TodayStack() {
  const theme = useTheme();
  return (
    <ThemeProvider value={{ ...theme, colors: { ...theme.colors, background: 'transparent' } }}>
      <Stack
        screenLayout={ScreenPath}
        screenOptions={({ route }) => ({ title: routeTitle(route.name) })}
      >
        <Stack.Screen name="index" options={{ headerShown: false }} />
      </Stack>
    </ThemeProvider>
  );
}
