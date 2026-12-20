import { View } from 'react-native';
import Animated from 'react-native-reanimated';
import { GlassDeckSky } from '@gymos/ui';
import { ClientsNativeEnd } from './clients-native-end.native';
import { ClientsNativeHead } from './clients-native-head.native';
import { ClientsNativeRow } from './clients-native-row.native';
import { ClientsNativeScroll } from './clients-native-scroll.native';
import { ClientsNativeStatusVeil } from './clients-native-status-veil.native';
import { clientsFailedAt } from './clients-pages';
import { useClientsNativeScreen } from './use-clients-native-screen.native';

/**
 * Glass Deck Clients on iPhone (docs/revamp/design/clients/design.md), the phone layout at every width (O409):
 * the veiled sky, one list holding the title row, the search plate, the tray and the rows; the plate rides up
 * with the title row and is held at the column's top, far glass to near (4). Rows scroll on under the
 * status bar above the pinned plate (O409 Q7). The dock is the shell's. Web: `clients-screen.tsx`.
 */
export const ClientsNativeScreen = () => {
  const { m, listRef, plateStyle, data, onRow, onRetry, getItemLayout, keyExtractor } =
    useClientsNativeScreen();
  const { layout } = m;
  return (
    <View style={{ flex: 1, overflow: 'hidden' }}>
      <GlassDeckSky veil />
      <Animated.FlatList
        ref={listRef}
        data={data}
        keyExtractor={keyExtractor}
        getItemLayout={getItemLayout}
        renderItem={({ item }) => {
          const failed = clientsFailedAt(item, m.roster.failedPages);
          return (
            <ClientsNativeRow
              index={item}
              row={m.rowAt(item)}
              message={failed.retry !== null}
              still={failed.still}
              list={layout.list}
              look={m.look}
              onLens={m.lens === item}
              today={m.today}
              onRow={onRow}
              onRetry={onRetry}
            />
          );
        }}
        ListHeaderComponent={<ClientsNativeHead m={m} plateStyle={plateStyle} />}
        // Bottom to top: the foot with the tray, the rows, the head with the plate that rows pass under
        // (https://reactnative.dev/docs/layout-props#zindex; Reanimated's `CellRendererComponentStyle` styles
        // each row's cell).
        ListHeaderComponentStyle={{ zIndex: 2 }}
        CellRendererComponentStyle={{ zIndex: 1 }}
        ListFooterComponent={data.length === 0 ? undefined : <ClientsNativeEnd m={m} />}
        renderScrollComponent={(props) => (
          <ClientsNativeScroll {...props} scroller={m.refs.scroller} />
        )}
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
      <ClientsNativeStatusVeil layout={layout} />
    </View>
  );
};
