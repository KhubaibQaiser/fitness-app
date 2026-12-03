import { Stack } from 'expo-router';
import { HomeScreen } from '@gymos/app/features/home';

export default function HomePage() {
  return (
    <>
      {/* The mock has no line between the title bar and the pinned chip strip: one glass surface (O158). */}
      {/* The large-title twin covers the bar while the title is expanded or collapsing; unverified on a device. */}
      <Stack.Screen
        options={{ headerShadowVisible: false, headerLargeTitleShadowVisible: false }}
      />
      <HomeScreen />
    </>
  );
}
