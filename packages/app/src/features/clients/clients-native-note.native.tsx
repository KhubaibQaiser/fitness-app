import { View } from 'react-native';
import { GdEmptyNote } from '../../glass-deck/gd-empty-note';
import { CLIENTS_NOTE } from './clients-copy';
import { clientsNativeNoteBox } from './clients-native-list';
import type { ClientsScreenModel } from './use-clients-screen';

/**
 * The full-screen note of a failed first load or a first run (design.md 6, states 7 and 6), centred where the
 * web's is (`clients-screen-browser.tsx`), under the title row so its "New client" stays reachable.
 */
export const ClientsNativeNote = ({ m }: { m: ClientsScreenModel }) => {
  const note = m.roster.failed ? CLIENTS_NOTE.error : CLIENTS_NOTE.first;
  const box = clientsNativeNoteBox(m.layout, m.firstRun, m.noteBottom);
  return (
    <View
      pointerEvents="box-none"
      style={{
        position: 'absolute',
        top: box.top,
        start: 0,
        end: 0,
        bottom: 0,
        paddingBottom: box.paddingBottom,
      }}
    >
      <GdEmptyNote
        icon={note.icon}
        title={note.title}
        line={note.body}
        action={{
          label: note.action.label,
          onPress: note.action.does === 'retry' ? m.roster.retry : m.onNew,
        }}
      />
    </View>
  );
};
