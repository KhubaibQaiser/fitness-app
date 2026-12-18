import { Stack } from 'expo-router';
import { TodayNativeScreen } from '@gymos/app/features/today-deck/today-native-screen.native';

/** Today is the Glass Deck screen (PR 8): it draws its own header and dock, so the stack shows no bar. */
export default function TodayPage() {
  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <TodayNativeScreen />
    </>
  );
}
