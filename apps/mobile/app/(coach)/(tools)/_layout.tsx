import { Stack } from 'expo-router';
import { routeTitle } from '@gymos/app/features/shell/route-map';
import { ScreenPath } from '@gymos/app/features/shell/screen-path';
import { CanvasPanel } from '../../../src/coach-shell/canvas-panel';
import { TabSky } from '../../../src/coach-shell/tab-sky';

export const unstable_settings = { initialRouteName: 'tools/index' };

/** Tools' stack: the root with a large title, and both guides pushed with the tab bar kept. */
export default function ToolsStack() {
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
          <Stack.Screen name="tools/index" options={{ headerLargeTitleEnabled: true }} />
        </Stack>
      </CanvasPanel>
    </TabSky>
  );
}
