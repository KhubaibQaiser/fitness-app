import { Stack } from 'expo-router';
import { routeTitle } from '@gymos/app/features/shell/route-map';
import { ScreenPath } from '@gymos/app/features/shell/screen-path';
import { ClearStackTheme } from '../../../src/coach-shell/clear-stack-theme';
import { TabSky } from '../../../src/coach-shell/tab-sky';

/**
 * The Inbox's own stack (O409): the dock marks it current. The Inbox is the Glass Deck screen: it draws its own
 * title, shows no bar and no back button (O258, O420), and stands on the tab's own sky (O421), so the stack draws
 * no canvas. No `unstable_settings` (O425).
 */
export default function InboxStack() {
  return (
    <TabSky>
      <ClearStackTheme>
        <Stack
          screenLayout={ScreenPath}
          screenOptions={({ route }) => ({ title: routeTitle(route.name) })}
        >
          <Stack.Screen name="notifications/index" options={{ headerShown: false }} />
        </Stack>
      </ClearStackTheme>
    </TabSky>
  );
}
