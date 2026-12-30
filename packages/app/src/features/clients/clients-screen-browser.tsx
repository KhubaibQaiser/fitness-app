'use client';

import { Text, View, type ViewStyle } from 'react-native';
import { View as Box } from 'tamagui';
import { GD_MS } from '@gymos/ui';
import { GdEmptyNote } from '../../glass-deck/gd-empty-note/gd-empty-note';
import { GdOfflinePill } from '../../glass-deck/gd-offline-pill';
import { IntakeDraftsSheet } from '../intake-deck/intake-drafts/intake-drafts-sheet';
import { useIntakeDraftsSheet } from '../intake-deck/intake-drafts/use-intake-drafts-sheet';
import { CLIENTS_NOTE, CLIENTS_PICK, CLIENTS_WORDS } from './clients-copy';
import { CLIENTS_RING_CLASS } from './clients-web-css';
import { ClientsColumn } from './components/clients-column';
import { useClientsScreen } from './use-clients-screen';

const HIDDEN = {
  position: 'absolute',
  width: 1,
  height: 1,
  overflow: 'hidden',
  opacity: 0,
} as const;
const web = (css: Record<string, string | number>): ViewStyle => css;

/** The screen's content once the browser is known: the hook reads the address, the day and the storage as its first state. The sky is `ClientsScreen`'s. */
export const ClientsScreenBrowser = ({ openId }: { openId: string | null }) => {
  const drafts = useIntakeDraftsSheet();
  const m = { ...useClientsScreen(openId), onNew: drafts.onNew };
  const note = m.roster.failed ? CLIENTS_NOTE.error : m.firstRun ? CLIENTS_NOTE.first : null;
  return (
    <>
      <ClientsColumn m={m} bare={note !== null} />
      {m.pane === null || note !== null ? null : (
        // On the sky, centred in the page's box; it fades out as a page comes in and back as it leaves.
        <View
          role="region"
          aria-label="Client details"
          aria-hidden={!m.pick}
          pointerEvents="none"
          style={[
            {
              position: 'absolute',
              top: m.pane.top,
              start: m.pane.start,
              width: m.pane.width,
              height: m.pane.height,
              opacity: m.pick ? 1 : 0,
            },
            web({
              transition: `opacity ${m.reduced ? GD_MS.reduced : GD_MS.move}ms linear`,
            }),
          ]}
        >
          <GdEmptyNote icon="users" title={CLIENTS_PICK.title} line={CLIENTS_PICK.line} />
        </View>
      )}
      {m.pane === null || !m.roster.offline ? null : (
        <GdOfflinePill
          words={CLIENTS_WORDS.offline}
          style={{
            position: 'absolute',
            top: m.layout.top,
            start: m.pane.start,
            maxWidth: m.pane.width,
          }}
        />
      )}
      {note === null ? null : (
        // Centred in the content area, as every page's full-page note.
        <Box
          className={CLIENTS_RING_CLASS}
          style={{
            ...m.noteBox,
            zIndex: 3,
          }}
          pointerEvents="box-none"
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
        </Box>
      )}
      <IntakeDraftsSheet m={drafts} />
      <View aria-live="polite" style={HIDDEN}>
        <Text>{m.say}</Text>
      </View>
    </>
  );
};
