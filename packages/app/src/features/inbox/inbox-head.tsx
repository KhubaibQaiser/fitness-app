'use client';

import { Text, View } from 'react-native';
import { GLASS_DECK_COLORS } from '@gymos/ui';
import { gdText } from '../../glass-deck/gd-text';
import { INBOX_WORDS } from './inbox-copy';
import type { InboxLayout } from './inbox-layout';

/**
 * The head (design.md 5.1): "Inbox" alone, no button and no back button. Phone: 52 tall with 12 under it, the
 * title centred in the rest (as Clients' head with its button, so a dock switch does not move it). From 1024 the
 * shell's page header (shared 9.33): the title from the top of a 76 px block.
 */
export const InboxHead = ({ layout, theme }: { layout: InboxLayout; theme: 'light' | 'dark' }) => {
  const phone = layout.list === 'phone';
  return (
    <View
      testID="inbox-block-head"
      style={{
        height: layout.headHeight,
        paddingBottom: phone ? 12 : 0,
        justifyContent: phone ? 'center' : 'flex-start',
      }}
    >
      <Text
        role="heading"
        aria-level={1}
        nativeID="inbox-title"
        numberOfLines={1}
        style={[gdText('screenTitle', layout.bp), { color: GLASS_DECK_COLORS[theme].inkSky }]}
      >
        {INBOX_WORDS.title}
      </Text>
    </View>
  );
};
