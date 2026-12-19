import { Stack } from 'expo-router';
import { routeTitle } from '@gymos/app/features/shell/route-map';
import { ScreenPath } from '@gymos/app/features/shell/screen-path';
import { ClearStackTheme } from '../../../src/coach-shell/clear-stack-theme';
import { TabSky } from '../../../src/coach-shell/tab-sky';

export const unstable_settings = { initialRouteName: 'index' };

/**
 * Today's stack. Today is the Glass Deck screen: it draws its own header, shows no bar, and stands on the
 * tab's own sky (O409, O421), so its stack draws no canvas of its own: the native stack paints the theme's background
 * behind every screen, and here that background is clear.
 */
export default function TodayStack() {
  return (
    <TabSky>
      <ClearStackTheme>
        <Stack
          screenLayout={ScreenPath}
          screenOptions={({ route }) => ({ title: routeTitle(route.name) })}
        >
          <Stack.Screen name="index" options={{ headerShown: false }} />
        </Stack>
      </ClearStackTheme>
    </TabSky>
  );
}
