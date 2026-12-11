'use client';

import { Text, View } from 'react-native';
import { GdIcon, GdRoll, GLASS_DECK_COLORS, type GlassDeckMode } from '@gymos/ui';
import { GdPressable } from '../../glass-deck/gd-pressable';
import { CLIENTS_SORT, clientsSortName, type ClientsSort } from './clients-copy';
import { CLIENTS_SORT_LINE } from './clients-layout';
import { clientsText } from './clients-type';

/**
 * The sort line (design.md 5.3): a text button on its own line under the plate, at the column's right
 * (owner, 2026-12-10), whose label rolls between the two orders. 28
 * tall with 8 px of touch around it.
 */
export const ClientsSortLine = ({
  sort,
  theme,
  rolls,
  onPress,
}: {
  sort: ClientsSort;
  theme: GlassDeckMode;
  /** False until the first answer: the label is set fresh, with no roll (7.1). */
  rolls: boolean;
  onPress: () => void;
}) => {
  const ink = GLASS_DECK_COLORS[theme].inkSky;
  const type = clientsText(13, 500);
  return (
    <View
      testID="clients-block-sort"
      style={{
        minHeight: CLIENTS_SORT_LINE,
        paddingHorizontal: 12,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'flex-end',
      }}
    >
      <GdPressable
        role="button"
        aria-label={clientsSortName(sort)}
        onPress={onPress}
        hitSlopY={8}
        hitSlop={8}
        contentStyle={{
          minHeight: 28,
          borderRadius: 8,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 6,
        }}
      >
        <GdIcon name="sort" use="listStatus" color={ink} />
        <Text style={[type, { color: ink }]}>
          <GdRoll
            value={CLIENTS_SORT[sort]}
            ready={rolls}
            anchor="end"
            style={type}
            lineHeight={20}
          />
        </Text>
      </GdPressable>
    </View>
  );
};
