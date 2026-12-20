import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ToolsNativeScreen } from '@gymos/app/features/tools-deck/tools-native-screen.native';

/**
 * Glass Deck Tools (S10): it draws its own head over the tab's sky, with no stack header (O409). Each time the
 * tab comes into focus (first load, and from another dock item) the deck rises again (Tools 7.1), so the route
 * counts its arrivals with expo-router's `useFocusEffect` (https://docs.expo.dev/router/reference/hooks/).
 */
export default function ToolsPage() {
  const [arrival, setArrival] = useState(0);
  const [focused, setFocused] = useState(true);
  useFocusEffect(
    useCallback(() => {
      setArrival((n) => n + 1);
      setFocused(true);
      return () => setFocused(false);
    }, []),
  );
  return <ToolsNativeScreen arrival={arrival} focused={focused} />;
}
