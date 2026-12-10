'use client';

import { Text, View } from 'react-native';
import { GLASS_DECK_COLORS, type GlassDeckMode } from '@gymos/ui';
import { inboxText } from './inbox-type';

/** A day group's label (design.md 5.4): a tray row 36 tall, padding 14 12 6, a 12/16 500 `ink-2` heading. */
export const InboxGroupLabel = ({
  text,
  theme,
  boxRef,
}: {
  text: string;
  theme: GlassDeckMode;
  boxRef: (node: unknown) => void;
}) => (
  <View
    ref={boxRef}
    // Out of the tree: a list's children must be items, and each row's name already carries its day and time.
    aria-hidden
    style={{ height: 36, paddingTop: 14, paddingHorizontal: 12, paddingBottom: 6 }}
  >
    <Text style={[inboxText(12, 500, 16), { color: GLASS_DECK_COLORS[theme].ink2 }]}>{text}</Text>
  </View>
);
