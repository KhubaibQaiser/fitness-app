import { Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { GD_LIST, GdFocusLens, GdListTray } from '@gymos/ui';
import { CLIENTS_WORDS } from './clients-copy';
import { clientsNativeTrayFromEnd } from './clients-native-list';
import type { clientsEndEnter } from './clients-native-row-motion.native';
import { clientsText } from './clients-type';
import type { ClientsScreenModel } from './use-clients-screen';

/**
 * The native roster's foot (design.md 5.4): the far-glass tray with the lens, laid from here up behind every row
 * (the list draws the rows over the foot), "End of the list" under it, and the room
 * that keeps the last row clear of the dock (4). A list's foot is always drawn, so the tray and the lens stay
 * while the rows over them come and go.
 */
export const ClientsNativeEnd = ({
  m,
  loading,
  endKey,
  entering,
}: {
  m: ClientsScreenModel;
  loading: boolean;
  /** A new answer draws the end line again, so its entrance plays (7.1 step 4, 7.4). */
  endKey: string;
  entering: ReturnType<typeof clientsEndEnter>;
}) => {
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
        <Animated.View key={endKey} {...(entering === undefined ? {} : { entering })}>
          <Text style={[clientsText(13, 400), { color: m.c.ink2 }]}>{CLIENTS_WORDS.end}</Text>
        </Animated.View>
      )}
    </View>
  );
};
