import { useNavigation } from 'expo-router';
import { useMemo } from 'react';
import { ClientsNativeScreen } from '@gymos/app/features/clients/clients-native-screen.native';

/**
 * The roster is the Glass Deck screen (native C2); the shell draws the dock around it (O409). It hears two focus
 * events (https://reactnavigation.org/docs/navigation-events): its own, when it comes into view (the tab chosen,
 * or a pushed hub popped), which reads the roster again; and the Clients stack's, when the tab is chosen, which
 * plays the entrance again (https://reactnavigation.org/docs/navigation-object#getparent). The tab is mounted at
 * start and frozen while away, so the screen cannot learn either from its path.
 */
export default function ClientsPage() {
  const navigation = useNavigation();
  const focus = useMemo(
    () => ({
      onScreenFocus: (listener: () => void) => navigation.addListener('focus', listener),
      onTabFocus: (listener: () => void) => {
        const stack = navigation.getParent();
        if (stack === undefined)
          throw new Error('ClientsPage: the roster has no Clients stack above it');
        return stack.addListener('focus', listener);
      },
    }),
    [navigation],
  );
  return <ClientsNativeScreen onScreenFocus={focus.onScreenFocus} onTabFocus={focus.onTabFocus} />;
}
