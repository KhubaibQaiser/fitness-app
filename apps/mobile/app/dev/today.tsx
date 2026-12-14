import { Redirect, Stack, useLocalSearchParams } from 'expo-router';
import { TodayFixtureFrame } from '@gymos/app/features/today-deck/today-fixture-frame';
import { TodayNativeScreen } from '@gymos/app/features/today-deck/today-native-screen.native';

/**
 * Dev only: Glass Deck Today from a named fixture, no sign-in (PR 8 pass 5), opened by the deep link
 * `exp://<host>/--/dev/today?fixture=<name>`. A release build sends it to `/` instead, and the fixture itself
 * throws outside development.
 */
export default function DevTodayPage() {
  const { fixture } = useLocalSearchParams<{ fixture?: string }>();
  if (process.env.NODE_ENV === 'production') return <Redirect href="/" />;
  if (typeof fixture !== 'string') throw new Error('/dev/today needs one ?fixture=<name>');
  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <TodayFixtureFrame name={fixture}>
        <TodayNativeScreen />
      </TodayFixtureFrame>
    </>
  );
}
