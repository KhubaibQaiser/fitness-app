import { Stack } from 'expo-router';
import { routeTitle } from '@gymos/app/features/shell/route-map';
import { ClearStackTheme } from '../../../src/coach-shell/clear-stack-theme';
import { PanelScreenLayout } from '../../../src/coach-shell/panel-screen-layout';
import { TabSky } from '../../../src/coach-shell/tab-sky';

export const unstable_settings = { initialRouteName: 'tools/index' };

/** Tools' stack: the root with a large title, and both guides pushed with the tab bar kept. */
export default function ToolsStack() {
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
          <Stack.Screen name="tools/index" options={{ headerLargeTitleEnabled: true }} />
        </Stack>
      </ClearStackTheme>
    </TabSky>
  );
}
