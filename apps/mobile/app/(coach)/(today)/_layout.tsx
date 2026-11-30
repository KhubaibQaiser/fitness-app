import { router, Stack } from 'expo-router';
import { NativeBell } from '@gymos/app/features/shell/native-bell';
import { routeTitle } from '@gymos/app/features/shell/route-map';
import { ScreenPath } from '@gymos/app/features/shell/screen-path';

export const unstable_settings = { initialRouteName: 'index' };

const openInbox = () => router.push('/notifications');

/** Today's stack: Today with a large title and the bell, and the inbox pushed from it (O71, O72). */
export default function TodayStack() {
  return (
    <Stack
      screenLayout={ScreenPath}
      screenOptions={({ route }) => ({ title: routeTitle(route.name) })}
    >
      <Stack.Screen
        name="index"
        options={{
          headerLargeTitleEnabled: true,
          headerRight: () => <NativeBell onOpen={openInbox} />,
        }}
      />
    </Stack>
  );
}
