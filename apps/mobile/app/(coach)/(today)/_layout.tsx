import { Stack } from 'expo-router';
import { routeTitle } from '@gymos/app/features/shell/route-map';

export const unstable_settings = { initialRouteName: 'index' };

/** Today's stack: Today with a large title, and the inbox pushed from the bell (O71, O72). */
export default function TodayStack() {
  return (
    <Stack screenOptions={({ route }) => ({ title: routeTitle(route.name) })}>
      <Stack.Screen name="index" options={{ headerLargeTitleEnabled: true }} />
    </Stack>
  );
}
