import 'react-native-gesture-handler';
import { router, Stack, type Href } from 'expo-router';
import * as ScreenOrientation from 'expo-screen-orientation';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { Dimensions, Platform } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { SolitoProvider } from 'solito';
import { setSessionPresence } from '@gymos/app/features/shell/session-presence';
import { locksPortrait } from '@gymos/app/features/shell/shell-layout';
import { useSessionPresence } from '@gymos/app/features/shell/use-session-presence';
import { brandSettled } from '@gymos/app/provider/use-tenant-brand';
import { hydrateStorage } from '@gymos/platform';
import { configureMobileApiClient, hasStoredMobileSession } from '../src/configure-mobile-api';
import { expoGoLaunchPath } from '../src/expo-go-launch-path';
import { MobileProviders } from '../src/mobile-providers';
import { NavigationTheme } from '../src/navigation-theme/navigation-theme';
import { fontsSettled } from '../src/use-font-gate';

void SplashScreen.preventAutoHideAsync();

// Phones stay portrait and tablets rotate (O8). iOS does it in app.json; Android's manifest has one
// orientation for every device, so it is set once here at launch. A failed call is logged with its cause.
if (Platform.OS === 'android') {
  const { width, height } = Dimensions.get('screen');
  (locksPortrait(width, height)
    ? ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP)
    : ScreenOrientation.unlockAsync()
  ).catch((cause: unknown) => {
    console.error(`Orientation at launch (screen ${width}x${height} dp) failed`, cause);
  });
}

// Solito's links and pushes go through Expo Router, so a pushed screen lands in its own tab's stack
// with a back button and edge-swipe back (F6 device bug A). Solito hands over plain strings; a guard,
// not a cast, makes them Href, since typed routes narrow Href only where their types were generated.
const isAppPath = (href: string): href is Extract<Href, string> => href.startsWith('/');
const appPath = (link: string): Extract<Href, string> => {
  // A second name, so the error still reads the string where Href is plain string (no typed routes).
  const href = link;
  if (isAppPath(href)) return href;
  throw new Error(`Solito link "${link}" is not an app path`);
};
const openPath = (link: string) => router.navigate(appPath(link));
const NAVIGATION = { useLinkTo: () => openPath };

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
      // After the session guard has settled, so it cannot redirect the link away (Expo Go only; null elsewhere).
      const launchPath = await expoGoLaunchPath();
      if (!cancelled && launchPath !== null) router.replace(appPath(launchPath));
    };
    void boot();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <SafeAreaProvider>
      <MobileProviders openPlace={openPath}>
        <SolitoProvider middleware={NAVIGATION}>
          <NavigationTheme>
            {(statusBarStyle) => (
              // Signing in crossfades into the shell (motion.md §4.1); each group draws its own headers. The
              // status bar style on these two screens holds for every screen inside them that sets none,
              // except a full-screen modal, which UIKit asks itself (client intake today).
              <Stack screenOptions={{ headerShown: false, animation: 'fade', statusBarStyle }}>
                {/* expo-router 58 renders a failed guard as a redirect; (auth) has no index, so name the target. */}
                <Stack.Protected guard={signedIn} redirectTo="/login">
                  <Stack.Screen name="(coach)" />
                </Stack.Protected>
                <Stack.Protected guard={!signedIn}>
                  <Stack.Screen name="(auth)" />
                </Stack.Protected>
              </Stack>
            )}
          </NavigationTheme>
        </SolitoProvider>
      </MobileProviders>
    </SafeAreaProvider>
  );
}
