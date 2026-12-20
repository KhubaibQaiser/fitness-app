import { RefreshControl, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { GlassDeckSky } from '@gymos/ui';
import { ClientsNativeEnd } from './clients-native-end.native';
import { ClientsNativeHead } from './clients-native-head.native';
import { ClientsNativeNote } from './clients-native-note.native';
import { ClientsNativeRow } from './clients-native-row.native';
import { ClientsNativeScroll } from './clients-native-scroll.native';
import { ClientsNativeStatusVeil } from './clients-native-status-veil.native';
import { clientsFailedAt } from './clients-pages';
import { ClientsScrubber } from './clients-scrubber';
import { useClientsNativeScreen } from './use-clients-native-screen.native';

/**
 * Glass Deck Clients on iPhone (docs/revamp/design/clients/design.md), the phone layout at every width (O409):
 * the veiled sky, one list holding the title row, the search plate, the tray and the rows; the plate rides up
 * with the title row and is held at the column's top, far glass to near (4). Rows scroll on under the status bar
 * above the pinned plate (O409 Q7). The dock is the shell's. Web: `clients-screen.tsx`. States (design.md 6):
 * waiting rows while loading, the note under the plate when nobody is in the answer, and over a bare column (no
 * plate) the full-screen note of a failed first load or a first run.
 */
export const ClientsNativeScreen = ({
  onScreenFocus,
  onScreenBlur,
  onTabFocus,
}: {
  /** Subscribes to the roster coming into view (the tab chosen, or a pushed hub popped); returns the unsubscribe. */
  onScreenFocus: (listener: () => void) => () => void;
  /** Subscribes to the roster leaving view (a pushed hub covering it); returns the unsubscribe. */
  onScreenBlur: (listener: () => void) => () => void;
  /** Subscribes to the Clients tab being chosen; returns the unsubscribe. */
  onTabFocus: (listener: () => void) => () => void;
}) => {
  const {
    m,
    shows,
    listRef,
    plateStyle,
    data,
    onRow,
    onRetry,
    onDown,
    onUp,
    motion,
    refreshing,
    onRefresh,
    getItemLayout,
    keyExtractor,
  } = useClientsNativeScreen(onScreenFocus, onScreenBlur, onTabFocus);
  const { layout } = m;
  const tray = shows === 'rows' || shows === 'loading';
  return (
    <View style={{ flex: 1, overflow: 'hidden' }}>
      <GlassDeckSky veil />
      <Animated.FlatList
        ref={listRef}
        data={data}
        keyExtractor={keyExtractor}
        getItemLayout={getItemLayout}
        {...(motion.slide === undefined ? {} : { itemLayoutAnimation: motion.slide })}
        renderItem={({ item }) => {
          const failed = clientsFailedAt(item, m.roster.failedPages);
          const row = m.rowAt(item);
          return (
            <ClientsNativeRow
              {...motion.motionOf(item, row)}
              index={item}
              row={row}
              message={failed.retry !== null}
              still={failed.still}
              list={layout.list}
              look={m.look}
              onLens={m.lens === item}
              today={m.today}
              onRow={onRow}
              onRetry={onRetry}
              onDown={onDown}
              onUp={onUp}
              onShown={motion.onShown}
              slow={m.slow}
              entrance={motion.entrance}
              reduced={m.reduced}
            />
          );
        }}
        ListHeaderComponent={<ClientsNativeHead m={m} shows={shows} plateStyle={plateStyle} />}
        // Bottom to top: the foot with the tray, the rows, the head with the plate that rows pass under
        // (https://reactnative.dev/docs/layout-props#zindex; Reanimated's `CellRendererComponentStyle` styles
        // each row's cell).
        ListHeaderComponentStyle={{ zIndex: 2 }}
        CellRendererComponentStyle={{ zIndex: 1 }}
        ListFooterComponent={
          tray ? (
            <ClientsNativeEnd
              m={m}
              loading={shows === 'loading'}
              endKey={motion.endKey}
              entering={motion.endEntering}
            />
          ) : undefined
        }
        renderScrollComponent={(props) => (
          <ClientsNativeScroll {...props} scroller={m.refs.scroller} />
        )}
        // https://reactnative.dev/docs/refreshcontrol
        refreshControl={
          shows === 'rows' || shows === 'chipNote' ? (
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={m.c.ink2} />
          ) : undefined
        }
        onScroll={m.onScroll}
        onLayout={m.onLayout}
        scrollEventThrottle={16}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentInsetAdjustmentBehavior="never"
        contentContainerStyle={{ paddingTop: layout.top, paddingHorizontal: layout.start }}
        initialNumToRender={14}
        maxToRenderPerBatch={14}
        windowSize={5}
      />
      {shows === 'rows' ? (
        // The scrubber rides the column's right edge (design.md 5.10, shared 9.19); its strip is placed from the
        // column's top, as in the web column. Each new bubble word during a drag ticks the "step" haptic
        // (`useGdScrubber`).
        <View
          pointerEvents="box-none"
          style={{
            position: 'absolute',
            top: layout.top,
            start: layout.start,
            width: layout.width,
            bottom: 0,
          }}
        >
          <ClientsScrubber m={m} />
        </View>
      ) : null}
      {shows === 'note' ? <ClientsNativeNote m={m} /> : null}
      <ClientsNativeStatusVeil layout={layout} />
    </View>
  );
};
