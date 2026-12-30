'use client';

import { Text, View } from 'react-native';
import { InboxColumn } from './components/inbox-column';
import { InboxNote } from './components/inbox-note';
import { useInboxScreen } from './use-inbox-screen';

const HIDDEN = {
  position: 'absolute',
  width: 1,
  height: 1,
  overflow: 'hidden',
  opacity: 0,
} as const;

export const InboxScreenBrowser = () => {
  const m = useInboxScreen();
  return (
    <>
      <InboxColumn m={m} />
      {m.note === 'clear' || m.note === 'error' ? (
        <InboxNote m={m} note={m.note} box={m.noteBox} />
      ) : null}
      <View aria-live="polite" style={HIDDEN}>
        <Text>{m.say}</Text>
      </View>
    </>
  );
};
