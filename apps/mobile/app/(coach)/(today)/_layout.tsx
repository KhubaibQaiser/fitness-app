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
      // iOS: the collapsed bar draws the system material, so content never shows through it (F3).
      screenOptions={({ route }) => ({
        title: routeTitle(route.name),
        headerBlurEffect: 'systemChromeMaterial',
      })}
    >
      <Stack.Screen
        name="index"
        options={{
          headerLargeTitleEnabled: true,
          // The expanded title sits on the page: without it the bar's material is drawn there too.
          headerLargeStyle: { backgroundColor: 'transparent' },
          headerRight: () => <NativeBell onOpen={openInbox} />,
        }}
      />
    </Stack>
  );
}
