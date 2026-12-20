import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { AccountScreen } from '@gymos/app/features/account/account-screen.native';

/**
 * Account is the Glass Deck screen (S11); the tab draws the sky and the shell the dock (O409, O421). The tab stays
 * mounted, so each focus is counted as a visit and plays the entrance again, as arriving from another dock item
 * does on web (Account 7.1; https://docs.expo.dev/router/reference/hooks/#usefocuseffect).
 */
export default function AccountPage() {
  const [visit, setVisit] = useState(0);
  useFocusEffect(useCallback(() => setVisit((v) => v + 1), []));
  return <AccountScreen visit={visit} />;
}
