import { Stack } from 'expo-router';
import { routeTitle } from '@gymos/app/features/shell/route-map';

export const unstable_settings = { initialRouteName: 'settings/index' };

/** Account's stack (the `/settings` URLs): the root with a large title. */
export default function AccountStack() {
  return (
    <Stack screenOptions={({ route }) => ({ title: routeTitle(route.name) })}>
      <Stack.Screen name="settings/index" options={{ headerLargeTitleEnabled: true }} />
    </Stack>
  );
}
