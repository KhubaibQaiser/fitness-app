import 'react-native-gesture-handler';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { setSessionPresence } from '@gymos/app/features/shell/session-presence';
import { useSessionPresence } from '@gymos/app/features/shell/use-session-presence';
import { brandSettled } from '@gymos/app/provider/use-tenant-brand';
import { hydrateStorage } from '@gymos/platform';
import { configureMobileApiClient, hasStoredMobileSession } from '../src/configure-mobile-api';
import { MobileProviders } from '../src/mobile-providers';
import { fontsSettled } from '../src/use-font-gate';

void SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const signedIn = useSessionPresence();

  useEffect(() => {
    let cancelled = false;
    const boot = async () => {
      await hydrateStorage();
      configureMobileApiClient(() => {
        setSessionPresence(false);
      });
      const hasSession = await hasStoredMobileSession();
      setSessionPresence(hasSession);
      // The splash waits for the font gate (F2) and the tenant's brand (F1r); both resolve true in every outcome.
      if (!cancelled && (await Promise.all([fontsSettled(), brandSettled()])).every(Boolean)) {
        await SplashScreen.hideAsync();
      }
    };
    void boot();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <SafeAreaProvider>
      <MobileProviders>
        <StatusBar style="auto" />
        <Stack screenOptions={{ headerShown: false, animation: 'none' }}>
          {/* expo-router 58 renders a failed guard as a redirect; (auth) has no index, so name the target. */}
          <Stack.Protected guard={signedIn} redirectTo="/login">
            <Stack.Screen name="(coach)" />
          </Stack.Protected>
          <Stack.Protected guard={!signedIn}>
            <Stack.Screen name="(auth)" />
          </Stack.Protected>
        </Stack>
      </MobileProviders>
    </SafeAreaProvider>
  );
}
