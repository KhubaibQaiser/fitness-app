import { useNavigation } from 'expo-router';
import { useCallback } from 'react';
import { ClientsNativeScreen } from '@gymos/app/features/clients/clients-native-screen.native';

/**
 * The roster is the Glass Deck screen (native C2); the shell draws the dock around it (O409). Its tab is mounted
 * at start and frozen while away, so the screen learns that the tab came into view from the Clients stack's own
 * `focus` event, which fires when the tab is chosen and not when a pushed hub pops
 * (https://reactnavigation.org/docs/navigation-events, https://reactnavigation.org/docs/navigation-object#getparent).
 */
export default function ClientsPage() {
  const navigation = useNavigation();
  const onTabFocus = useCallback(
    (listener: () => void) => {
      const stack = navigation.getParent();
      if (stack === undefined)
        throw new Error('ClientsPage: the roster has no Clients stack above it');
      return stack.addListener('focus', listener);
    },
    [navigation],
  );
  return <ClientsNativeScreen onTabFocus={onTabFocus} />;
}
