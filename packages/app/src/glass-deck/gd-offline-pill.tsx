'use client';

import { Text, View, type ViewStyle } from 'react-native';
import { GD_RADIUS, GdIcon, GLASS_DECK_COLORS, GlassDeckRecipe, useGlassDeckMode } from '@gymos/ui';
import { gdText } from './gd-text';

/**
 * The offline pill (shared 9.29): the screen is showing its last data. The `off` icon and the words in 13/20
 * `ink-2` on the field fill with the edge ring, radius 10. The screen places it through `style`.
 */
export const GdOfflinePill = ({ words, style }: { words: string; style?: ViewStyle }) => {
  const c = GLASS_DECK_COLORS[useGlassDeckMode()];
  return (
    <View role="status" style={style}>
      <GlassDeckRecipe
        recipe="field"
        fieldRing="edge"
        radius={GD_RADIUS.notePill}
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: 6,
          paddingVertical: 2,
          paddingStart: 8,
          paddingEnd: 12,
        }}
      >
        <GdIcon name="off" use="listStatus" color={c.ink2} />
        <Text numberOfLines={1} style={[gdText('chartNotePill', 'desktop'), { color: c.ink2 }]}>
          {words}
        </Text>
      </GlassDeckRecipe>
    </View>
  );
};
