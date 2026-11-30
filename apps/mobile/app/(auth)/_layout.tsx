import { Stack } from 'expo-router';

export const unstable_settings = {
  initialRouteName: 'login',
};

// A real stack, so moving between the sign-in pages pushes and pops (F6 requirement 4). The pages draw
// their own split layout, so there's no system header.
export default function AuthLayout() {
  return <Stack screenOptions={{ headerShown: false }} />;
}
