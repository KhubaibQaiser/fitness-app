import { Stack } from 'expo-router';
import { routeTitle } from '@gymos/app/features/shell/route-map';
import { ScreenPath } from '@gymos/app/features/shell/screen-path';
import { ClearStackTheme } from '../../../src/coach-shell/clear-stack-theme';
import { PanelScreenLayout } from '../../../src/coach-shell/panel-screen-layout';
import { TabSky } from '../../../src/coach-shell/tab-sky';

/**
 * Tools' stack, on the tab's own sky (O421). The root is Glass Deck Tools: it draws its own head, so it shows
 * no bar and stands on no panel. Both guides are not rebuilt yet (old on web too): pushed with their large
 * titles on the canvas panel above the dock (9.33 "On native", O409). No router settings (O425).
 */
export default function ToolsStack() {
  return (
    <TabSky>
      <ClearStackTheme>
        <Stack
          screenLayout={(props) =>
            props.route.name === 'tools/index' ? (
              <ScreenPath {...props} />
            ) : (
              <PanelScreenLayout {...props} />
            )
          }
          // iOS: the collapsed bar draws the system material, so content never shows through it (F3).
          screenOptions={({ route }) => ({
            title: routeTitle(route.name),
            headerBlurEffect: 'systemChromeMaterial',
          })}
        >
          <Stack.Screen name="tools/index" options={{ headerShown: false }} />
        </Stack>
      </ClearStackTheme>
    </TabSky>
  );
}
