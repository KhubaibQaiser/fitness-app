import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { InboxNativeScreen } from '@gymos/app/features/inbox/inbox-native-screen.native';

/**
 * The Inbox is the Glass Deck screen (native I2); the tab draws the sky and the shell the dock (O409, O421). The
 * tab stays mounted, so each focus is counted as a visit and asks for the list again (O460;
 * https://docs.expo.dev/router/reference/hooks/#usefocuseffect).
 */
export default function NotificationsPage() {
  const [visit, setVisit] = useState(0);
  useFocusEffect(useCallback(() => setVisit((v) => v + 1), []));
  return <InboxNativeScreen visit={visit} />;
}
