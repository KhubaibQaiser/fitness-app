import { Stack } from 'expo-router';
import { routeTitle } from '@gymos/app/features/shell/route-map';
import { ScreenPath } from '@gymos/app/features/shell/screen-path';

export const unstable_settings = { initialRouteName: 'tools/index' };

/** Tools' stack: the root with a large title, and both guides pushed with the tab bar kept. */
export default function ToolsStack() {
  return (
    <Stack
      screenLayout={ScreenPath}
      screenOptions={({ route }) => ({ title: routeTitle(route.name) })}
    >
      <Stack.Screen name="tools/index" options={{ headerLargeTitleEnabled: true }} />
    </Stack>
  );
}
