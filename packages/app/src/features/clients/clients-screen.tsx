'use client';

import { Text, View, type ViewStyle } from 'react-native';
import { View as Box } from 'tamagui';
import { GD_MS, GlassDeckSky } from '@gymos/ui';
import { GdEmptyNote } from '../../glass-deck/gd-empty-note';
import { ClientsColumn } from './clients-column';
import { CLIENTS_NOTE, CLIENTS_PICK } from './clients-copy';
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
const web = (css: Record<string, string | number>): ViewStyle => css;

/**
 * Glass Deck Clients (docs/revamp/design/clients/design.md), the roster column: the veiled sky, the column, the
 * full-screen note of a first run or a failed load, and one live region. The navigation is the shell's
 * (`ShellFrame`). Full viewport. Desktop: a client's page opens beside the column (`openId`); with none open,
 * "No client selected" sits in the page's box (owner, 2026-12-10). Phone: the stage carries the open-client move.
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
          {note === null && !m.desktop ? <ClientsStage m={m} /> : null}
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
