'use client';

import { Text, View } from 'react-native';
import { View as Box } from 'tamagui';
import { GlassDeckSky } from '@gymos/ui';
import { GdEmptyNote } from '../../glass-deck/gd-empty-note';
import { ClientsColumn } from './clients-column';
import { CLIENTS_NOTE } from './clients-copy';
import { ClientsStage } from './clients-stage';
import { clientsRingClass } from './clients-web-css';
import { useClientsScreen } from './use-clients-screen';

const HIDDEN = {
  position: 'absolute',
  width: 1,
  height: 1,
  overflow: 'hidden',
  opacity: 0,
} as const;

/**
 * Glass Deck Clients (docs/revamp/design/clients/design.md), the roster column: the veiled sky, the column, the
 * stage with the client's card, the full-screen note of a first run or a failed load, and one live region. The
 * navigation is the shell's (`ShellFrame`). Full viewport. On desktop a client's page can be open beside the
 * column (`openId`); the stage then holds only its light, and the page draws the glass.
 */
export const ClientsScreen = ({ openId = null }: { openId?: string | null }) => {
  const m = useClientsScreen(openId);
  const note = m.roster.failed ? CLIENTS_NOTE.error : m.firstRun ? CLIENTS_NOTE.first : null;
  return (
    <Box className="gd-cl" style={{ flex: 1, minHeight: '100%' as never, overflow: 'hidden' }}>
      <GlassDeckSky veil />
      {m.mounted ? (
        <>
          <ClientsColumn m={m} bare={note !== null} />
          {note === null ? <ClientsStage m={m} /> : null}
          {note === null ? null : (
            // Lifted off the bottom at every width, as the prototype's `#note` (measured title at 361 and 439).
            <Box
              className={clientsRingClass(m.theme)}
              style={{ position: 'absolute', inset: 0, zIndex: 3, paddingBottom: m.noteBottom }}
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
        </>
      ) : null}
      {m.mounted ? (
        <View aria-live="polite" style={HIDDEN}>
          <Text>{m.say}</Text>
        </View>
      ) : null}
    </Box>
  );
};
