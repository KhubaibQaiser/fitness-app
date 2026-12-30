'use client';

import { View } from 'react-native';
import { GdEmptyNote } from '../../../glass-deck/gd-empty-note/gd-empty-note';
import type { clientsEmptyNote } from '../clients-copy';
import type { ClientsScreenModel } from '../use-clients-screen';

/** The note under the plate when a search or a chip shows nobody (design.md 6): its button clears the search or shows everyone. */
export const ClientsChipNote = ({
  m,
  note,
}: {
  m: ClientsScreenModel;
  note: ReturnType<typeof clientsEmptyNote>;
}) => (
  <View style={{ minHeight: 300 }}>
    <GdEmptyNote
      icon={note.icon}
      title={note.title}
      line={note.body}
      action={{
        label: note.action.label,
        onPress: note.action.does === 'clear' ? () => m.onType('') : () => m.onChip('all'),
      }}
    />
  </View>
);
