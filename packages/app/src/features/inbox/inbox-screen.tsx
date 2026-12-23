'use client';

import { Text, View } from 'react-native';
import { GlassDeckSky } from '@gymos/ui';
import { gdPageNoteBox } from '../../glass-deck/gd-page-note-box';
import { InboxColumn } from './inbox-column';
import { InboxNote } from './inbox-note';
import { useInboxScreen } from './use-inbox-screen';

const HIDDEN = {
  position: 'absolute',
  width: 1,
  height: 1,
  overflow: 'hidden',
  opacity: 0,
} as const;

/**
 * Glass Deck Inbox (docs/revamp/design/inbox/design.md), web: the veiled sky, the column and one polite live
 * region. The navigation is the shell's (`ShellFrame`), with the Inbox current and its count.
 */
export const InboxScreen = () => {
  const m = useInboxScreen();
  return (
    <View style={{ flex: 1, minHeight: '100%' as never, overflow: 'hidden' }}>
      <GlassDeckSky veil="inbox" />
      {m.mounted ? <InboxColumn m={m} /> : null}
      {m.mounted && (m.note === 'clear' || m.note === 'error') ? (
        <InboxNote
          m={m}
          note={m.note}
          box={gdPageNoteBox(m.layout.bp === 'phone' ? null : m.layout.start, m.layout.padBottom)}
        />
      ) : null}
      {m.mounted ? (
        <View aria-live="polite" style={HIDDEN}>
          <Text>{m.say}</Text>
        </View>
      ) : null}
    </View>
  );
};
