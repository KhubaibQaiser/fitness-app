'use client';

import { View } from 'react-native';
import { GlassDeckSky } from '@gymos/ui';
import { useInBrowser } from '../../components/use-in-browser';
import { InboxScreenBrowser } from './inbox-screen-browser';

/**
 * Glass Deck Inbox (docs/revamp/design/inbox/design.md), web: the veiled sky and, once the browser is
 * known, the column, its notes and one polite live region. The navigation is the shell's (`ShellFrame`), with the Inbox current and its count.
 */
export const InboxScreen = () => {
  const inBrowser = useInBrowser();
  return (
    <View style={{ flex: 1, minHeight: '100%' as never, overflow: 'hidden' }}>
      <GlassDeckSky veil="inbox" />
      {inBrowser ? <InboxScreenBrowser /> : null}
    </View>
  );
};
