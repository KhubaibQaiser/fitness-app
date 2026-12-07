import { useEffect } from 'react';
// Solito's own navigation hook: the React Navigation object that expo-router provides, so
// packages/app stays off expo-router and @react-navigation (as `use-back-navigation.native.ts`).
import { useNavigation } from 'solito/build/router/use-navigation';
import { refreshSkyHour } from '@gymos/ui';

type Navigation = { addListener: (event: 'focus', listener: () => void) => () => void };

/**
 * Native: the sky reads the clock again when this screen gains focus (ruling O237). The app returning to
 * the foreground is handled in `useSkyHour`. If the hour is the same nothing re-renders.
 */
export const useSkyFocus = () => {
  // Solito's native hook throws when there is no navigator, so this is never undefined here.
  const navigation = useNavigation() as Navigation;
  useEffect(() => navigation.addListener('focus', refreshSkyHour), [navigation]);
};
