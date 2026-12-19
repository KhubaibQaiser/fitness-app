import { View } from 'react-native';
import Animated from 'react-native-reanimated';
import { GlassDeckSky } from '@gymos/ui';
import { ClientsNativeEnd } from './clients-native-end.native';
import { ClientsNativeHead } from './clients-native-head.native';
import { CLIENTS_NATIVE_ROW_INSET } from './clients-native-list';
import { ClientsNativeNote } from './clients-native-note.native';
import { ClientsNativeScroll } from './clients-native-scroll.native';
import { clientsFailedAt } from './clients-pages';
import { ClientsPlate } from './clients-plate';
import { ClientsRow } from './clients-row';
import { useClientsNativeScreen } from './use-clients-native-screen.native';

/**
 * Glass Deck Clients on iPhone (docs/revamp/design/clients/design.md), the phone layout at every width (O409):
 * the veiled sky, one list holding the title row, the tray and the rows, and the search plate floating over it,
 * riding up with the title row and pinning at the column's top, far glass to near (4). Rows scroll on under the
 * status bar above the pinned plate (O409 Q7). The dock is the shell's. Web: `clients-screen.tsx`. States
 * (design.md 6): waiting rows while loading, the note under the plate when nobody is in the answer, and over a
 * bare column (no plate) the full-screen note of a failed first load or a first run.
 */
export const ClientsNativeScreen = () => {
  const { m, shows, listRef, plateStyle, data, getItemLayout, keyExtractor } =
    useClientsNativeScreen();
  const { layout } = m;
  return (
    <View style={{ flex: 1, overflow: 'hidden' }}>
      <GlassDeckSky veil />
      <Animated.FlatList
        ref={listRef}
        data={data}
        extraData={m}
        keyExtractor={keyExtractor}
        getItemLayout={getItemLayout}
        renderItem={({ item }) => (
          <View style={{ marginHorizontal: CLIENTS_NATIVE_ROW_INSET }}>
            <ClientsRow
              m={m}
              index={item}
              row={m.rowAt(item)}
              arrive={false}
              {...clientsFailedAt(item, m.roster.failedPages)}
              boxRef={undefined}
            />
          </View>
        )}
        ListHeaderComponent={<ClientsNativeHead m={m} shows={shows} />}
        ListFooterComponent={shows === 'rows' ? <ClientsNativeEnd m={m} /> : undefined}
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
      {shows === 'note' ? (
        <ClientsNativeNote m={m} />
      ) : (
        <Animated.View
          style={[
            {
              position: 'absolute',
              top: layout.top + layout.titleHeight,
              start: layout.start,
              width: layout.width,
            },
            plateStyle,
          ]}
        >
          <ClientsPlate m={m} />
        </Animated.View>
      )}
    </View>
  );
};
