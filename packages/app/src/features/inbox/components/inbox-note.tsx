'use client';

import { View, type ViewStyle } from 'react-native';
import { GdEmptyNote } from '../../../glass-deck/gd-empty-note/gd-empty-note';
import { INBOX_NOTES, inboxShowAll } from '../inbox-copy';
import type { InboxScreenModel } from '../use-inbox-screen';

/**
 * The notes (design.md 5.10): "Nothing needs action" with "Show all {N}" in the column's flow under the
 * plate, at least 300 tall; "Inbox clear" with "Go to Today" and the failed load with "Try again" in the
 * page's note box (`box`).
 */
export const InboxNote = ({
  m,
  note,
  box,
}: {
  m: InboxScreenModel;
  note: 'clear' | 'nothing' | 'error';
  box?: ViewStyle;
}) => {
  const n = INBOX_NOTES[note];
  const action =
    note === 'clear'
      ? { label: INBOX_NOTES.clear.action, onPress: m.onToday }
      : note === 'error'
        ? { label: INBOX_NOTES.error.action, onPress: m.retry }
        : { label: inboxShowAll(m.counts.all), onPress: m.onShowAll };
  return (
    <View style={box ?? { minHeight: 300 }}>
      <GdEmptyNote icon={n.icon} title={n.title} line={n.line} action={action} />
    </View>
  );
};
