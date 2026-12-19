import { Stack } from 'expo-router';
import { routeTitle } from '@gymos/app/features/shell/route-map';
import { ScreenPath } from '@gymos/app/features/shell/screen-path';
import { CanvasPanel } from '../../../src/coach-shell/canvas-panel';
import { TabSky } from '../../../src/coach-shell/tab-sky';

export const unstable_settings = { initialRouteName: 'notifications/index' };

/** The Inbox's own stack (O409): the dock marks it current. It has no back button on any platform (O258, O420). */
export default function InboxStack() {
  return (
    // Not rebuilt yet: on the canvas panel above the dock (9.33 "On native", O409), on the tab's own sky (O421).
    <TabSky>
      <CanvasPanel>
        <Stack
          screenLayout={ScreenPath}
          // iOS: the collapsed bar draws the system material, so content never shows through it (F3).
          screenOptions={({ route }) => ({
            title: routeTitle(route.name),
            headerBlurEffect: 'systemChromeMaterial',
          })}
        >
          <Stack.Screen name="notifications/index" options={{ headerLargeTitleEnabled: true }} />
        </Stack>
      </CanvasPanel>
    </TabSky>
  );
}
