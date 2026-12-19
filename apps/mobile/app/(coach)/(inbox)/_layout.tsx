import { Stack } from 'expo-router';
import { routeTitle } from '@gymos/app/features/shell/route-map';
import { ClearStackTheme } from '../../../src/coach-shell/clear-stack-theme';
import { PanelScreenLayout } from '../../../src/coach-shell/panel-screen-layout';
import { TabSky } from '../../../src/coach-shell/tab-sky';

/** The Inbox's own stack (O409): the dock marks it current. It has no back button on any platform (O258, O420). */
export default function InboxStack() {
  return (
    // Not rebuilt yet: on the canvas panel above the dock (9.33 "On native", O409), on the tab's own sky (O421).
    <TabSky>
      <ClearStackTheme>
        <Stack
          screenLayout={PanelScreenLayout}
          // iOS: the collapsed bar draws the system material, so content never shows through it (F3).
          screenOptions={({ route }) => ({
            title: routeTitle(route.name),
            headerBlurEffect: 'systemChromeMaterial',
          })}
        >
          <Stack.Screen name="notifications/index" options={{ headerLargeTitleEnabled: true }} />
        </Stack>
      </ClearStackTheme>
    </TabSky>
  );
}
