'use client';

import { Text, View } from 'react-native';
import { GlassDeckSurface } from '@gymos/platform';
import { GD_EMPTY_NOTE, GD_RADIUS_ROUND, GdIcon, type GdIconName } from '@gymos/ui';
import { GdButton } from './gd-button';
import { GdEmptyEnter } from './gd-empty-enter';
import { useGdEmptyNote } from './use-gd-empty-note';

export type GdEmptyNoteProps = {
  icon: GdIconName;
  title: string;
  line: string;
  /** The one way back: a `btn2`. Left out where the way on is beside the note (desktop Clients, no client open). */
  action?: { label: string; onPress: () => void };
};

/**
 * The empty-state note (shared design.md 9.7): a quiet, centred note on the sky. A 56 px far-glass disc with
 * an icon, a title, one line, and one way back. No celebration.
 */
export const GdEmptyNote = ({ icon, title, line, action }: GdEmptyNoteProps) => {
  const note = useGdEmptyNote();
  return (
    <GdEmptyEnter style={{ flex: 1 }}>
      <View
        role="status"
        style={{ flex: 1, padding: note.padding, alignItems: 'center', justifyContent: 'center' }}
      >
        <GlassDeckSurface
          depth="far"
          radius={GD_RADIUS_ROUND}
          style={{
            width: GD_EMPTY_NOTE.discSize,
            height: GD_EMPTY_NOTE.discSize,
            alignItems: 'center',
            justifyContent: 'center',
            marginBottom: GD_EMPTY_NOTE.discToTitle,
          }}
        >
          <GdIcon name={icon} use="noteDisc" color={note.ink} />
        </GlassDeckSurface>
        <Text style={note.title}>{title}</Text>
        <Text style={[note.line, { marginTop: GD_EMPTY_NOTE.titleToLine }]}>{line}</Text>
        {action === undefined ? null : (
          <View style={{ marginTop: GD_EMPTY_NOTE.lineToButton }}>
            <GdButton kind="btn2" label={action.label} onPress={action.onPress} />
          </View>
        )}
      </View>
    </GdEmptyEnter>
  );
};
