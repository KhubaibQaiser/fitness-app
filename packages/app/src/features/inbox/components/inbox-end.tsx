'use client';

import { Text } from 'react-native';
import type { GdColors } from '@gymos/ui';
import { INBOX_WORDS } from '../inbox-copy';
import { inboxText } from '../inbox-type';

/** "The latest 50 notices" after the last row when 50 show (design.md 5.9): centred, 13/20 `ink-2`, 16 above. */
export const InboxEnd = ({ c }: { c: GdColors }) => (
  <Text style={[inboxText(13, 400), { color: c.ink2, paddingTop: 16, textAlign: 'center' }]}>
    {INBOX_WORDS.end}
  </Text>
);
