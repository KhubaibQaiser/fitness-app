'use client';

import { Text, View } from 'react-native';
import { View as Box } from 'tamagui';
import { GlassDeckSky } from '@gymos/ui';
import { GdEmptyNote } from '../../glass-deck/gd-empty-note';
import { GdShell } from '../../glass-deck/gd-shell';
import { ClientsColumn } from './clients-column';
import { CLIENTS_NOTE } from './clients-copy';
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
 * full-screen note of a first run or a failed load, in the shell (the dock, or the sidebar from 1024), and one live region. Full viewport. The desktop
 * stage beside the column is left as sky: the client's card and the open-client move are later pull requests.
 */
export const ClientsScreen = () => {
  const m = useClientsScreen();
  const note = m.roster.failed ? CLIENTS_NOTE.error : m.firstRun ? CLIENTS_NOTE.first : null;
  return (
    <View style={{ flex: 1, minHeight: '100%' as never, overflow: 'hidden' }}>
      <GlassDeckSky veil />
      <GdShell active="/clients" onNavigate={m.navigate} ready={m.mounted}>
        {m.mounted ? (
          <>
            <ClientsColumn m={m} bare={note !== null} />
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
      </GdShell>
      {m.mounted ? (
        <View aria-live="polite" style={HIDDEN}>
          <Text>{m.say}</Text>
        </View>
      ) : null}
    </View>
  );
};
