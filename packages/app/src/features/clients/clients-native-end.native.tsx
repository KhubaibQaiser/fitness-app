import { Text, View } from 'react-native';
import { GD_LIST, GdFocusLens, GdListTray } from '@gymos/ui';
import { CLIENTS_WORDS } from './clients-copy';
import { clientsNativeTrayFromEnd } from './clients-native-list';
import { clientsText } from './clients-type';
import type { ClientsScreenModel } from './use-clients-screen';

/**
 * The native roster's foot (design.md 5.4): the far-glass tray with the lens, laid from here up behind every row
 * (the list draws the rows over the foot), "End of the list" under it, and the room
 * that keeps the last row clear of the dock (4). A list's foot is always drawn, so the tray and the lens stay
 * while the rows over them come and go.
 */
export const ClientsNativeEnd = ({ m, loading }: { m: ClientsScreenModel; loading: boolean }) => {
  const count = loading ? m.layout.loadingRows : m.roster.count;
  return (
    <View
      style={{
        paddingTop: GD_LIST.tray.padY + 16,
        paddingBottom: m.layout.padBottom,
        alignItems: 'center',
      }}
    >
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          top: clientsNativeTrayFromEnd(m.layout, count),
          start: 0,
          end: 0,
        }}
      >
        <GdListTray count={count} layout={m.layout.list} look={m.look}>
          {loading ? null : (
            <GdFocusLens index={m.lens} layout={m.layout.list} viewportHeight={m.layout.height} />
          )}
        </GdListTray>
      </View>
      {/* While loading (state 1) the roster's own rows wait in the tray and the end line is not drawn. */}
      {loading ? null : (
        <Text style={[clientsText(13, 400), { color: m.c.ink2 }]}>{CLIENTS_WORDS.end}</Text>
      )}
    </View>
  );
};
