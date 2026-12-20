import { memo } from 'react';
import { Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import type { RosterRow } from '@gymos/contracts';
import {
  GD_LIST,
  GdListRow,
  gdRowHeight,
  GdWaitingRow,
  type GdListLayout,
  type GlassLook,
} from '@gymos/ui';
import { GdPressable } from '../../glass-deck/gd-pressable';
import { CLIENTS_WORDS } from './clients-copy';
import { CLIENTS_MOTION } from './clients-motion';
import { CLIENTS_NATIVE_ROW_INSET } from './clients-native-list';
import { clientsText } from './clients-type';
import { useClientsNativeRow } from './use-clients-native-row.native';

type Props = {
  index: number;
  row: RosterRow | null;
  /** Its page failed and this place carries "Couldn't load more." (design.md 6, "Not drawn"). */
  message: boolean;
  /** Its page failed: it does not breathe. */
  still: boolean;
  list: GdListLayout;
  look: GlassLook;
  onLens: boolean;
  today: string;
  /** Stable for the screen's life, so a render of the screen alone draws no row again. */
  onRow: (index: number) => void;
  onRetry: (index: number) => void;
  /** A finger on the row brings the lens under it 70 ms in; lifting or cancelling lets it go (7.2). */
  onDown: (index: number) => void;
  onUp: () => void;
  /** The row has mounted, so its entrance or arrival has played (`useClientsNativeMotion`). */
  onShown: (id: string) => void;
  /** This row's place when a re-flow brings it (it fades in, 7.4), else null. */
  arriveIndex: number | null;
  /** This row's place for its leave when an answer drops it, or null under reduced motion. */
  leaveIndex: number | null;
  reduced: boolean;
  /** Its page landed over a waiting row: the kit row's 240 ms fade (shared 9.16). */
  arrive: boolean;
  /** A new answer is slow: the old rows dim to half (7.3). */
  slow: boolean;
  /** This row's place when it has the first entrance to play (7.1), else null. */
  enterIndex: number | null;
  /** Counts the entrances, so a new one plays on a row already drawn. */
  entrance: number;
};

/**
 * One place in the native roster (design.md 5.4), the web's `ClientsRow` on its own inputs: every one is a
 * primitive, a client from the query's data (kept by identity) or a stable callback, so `memo` skips a row whose
 * inputs did not change (https://react.dev/reference/react/memo). The waiting row, the failed page's message
 * and the client's row, inside the tray's side padding.
 */
export const ClientsNativeRow = memo(function ClientsNativeRow(p: Props) {
  const { c, view, enterStyle, entering, exiting } = useClientsNativeRow({
    row: p.row,
    today: p.today,
    list: p.list,
    enterIndex: p.enterIndex,
    entrance: p.entrance,
    onShown: p.onShown,
    arriveIndex: p.arriveIndex,
    leaveIndex: p.leaveIndex,
    reduced: p.reduced,
  });
  return (
    <Animated.View
      {...(entering === undefined ? {} : { entering })}
      {...(exiting === undefined ? {} : { exiting })}
      // The shared row raises the lens from pointer events, which iOS does not send here; a view's touch events
      // do (https://reactnative.dev/docs/view#ontouchstart). A scroll lets it go (`onScroll`, 7.5).
      {...(p.row === null
        ? {}
        : {
            onTouchStart: () => p.onDown(p.index),
            onTouchEnd: p.onUp,
            onTouchCancel: p.onUp,
          })}
      style={{ marginHorizontal: CLIENTS_NATIVE_ROW_INSET }}
    >
      {/* The entrance's and the slow answer's opacity sit inside, so they never override the arrival's own. */}
      <Animated.View
        style={[{ opacity: p.slow ? CLIENTS_MOTION.slowAnswer.opacity : 1 }, enterStyle]}
      >
        {view !== null ? (
          <GdListRow
            name={view.name}
            statusKind={view.kind}
            statusText={view.statusText}
            {...(view.figure === undefined ? {} : { figure: view.figure })}
            layout={p.list}
            onLens={p.onLens}
            look={p.look}
            arrive={p.arrive}
            accessibilityLabel={view.label}
            onPress={() => p.onRow(p.index)}
          />
        ) : !p.message ? (
          <GdWaitingRow layout={p.list} still={p.still} />
        ) : (
          <View
            style={{
              height: gdRowHeight(p.list),
              paddingHorizontal: GD_LIST.row.padEnd,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
            }}
          >
            <Text role="status" style={[clientsText(13, 400), { color: c.ink2 }]}>
              {CLIENTS_WORDS.moreFailed}
            </Text>
            <GdPressable
              role="button"
              onPress={() => p.onRetry(p.index)}
              hitSlopY={12}
              contentStyle={{ borderRadius: 8 }}
            >
              <Text style={[clientsText(13, 500), { color: c.inkSky }]}>{CLIENTS_WORDS.retry}</Text>
            </GdPressable>
          </View>
        )}
      </Animated.View>
    </Animated.View>
  );
});
