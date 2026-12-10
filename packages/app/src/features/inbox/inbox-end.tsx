'use client';

import { Text } from 'react-native';
import { GLASS_DECK_COLORS, type GlassDeckMode } from '@gymos/ui';
import { INBOX_WORDS } from './inbox-copy';
import { inboxText } from './inbox-type';

/** "The latest 50 notices" after the last row when 50 show (design.md 5.9): centred, 13/20 `ink-2`, 16 above. */
export const InboxEnd = ({ theme }: { theme: GlassDeckMode }) => (
  <Text
    style={[
      inboxText(13, 400),
      { color: GLASS_DECK_COLORS[theme].ink2, paddingTop: 16, textAlign: 'center' },
    ]}
  >
    {INBOX_WORDS.end}
  </Text>
);
