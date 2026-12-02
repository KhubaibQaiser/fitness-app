import { Stack } from 'expo-router';
import { routeTitle } from '@gymos/app/features/shell/route-map';
import { ScreenPath } from '@gymos/app/features/shell/screen-path';

export const unstable_settings = { initialRouteName: 'tools/index' };

/** Tools' stack: the root with a large title, and both guides pushed with the tab bar kept. */
export default function ToolsStack() {
  return (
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
  );
}
