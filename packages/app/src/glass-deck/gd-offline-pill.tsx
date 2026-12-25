'use client';

import { Text, View, type ViewStyle } from 'react-native';
import { GD_RADIUS, GdIcon, GlassDeckRecipe, useGdColors } from '@gymos/ui';
import { gdText } from './gd-text';

/**
 * The offline pill (shared 9.29): the screen is showing its last data. The `off` icon and the words in 13/20
 * `ink-2` on the field fill with the edge ring, radius 10. The screen places it through `style`.
 */
export const GdOfflinePill = ({ words, style }: { words: string; style?: ViewStyle }) => {
  const c = useGdColors();
  return (
    <View role="status" style={style}>
      <GlassDeckRecipe
        recipe="field"
        fieldRing="edge"
        radius={GD_RADIUS.notePill}
        style={{
          flexDirection: 'row',
          alignItems: 'flex-start',
          gap: 6,
          paddingVertical: 2,
          paddingStart: 8,
          paddingEnd: 12,
        }}
      >
        <View style={{ marginTop: 3 }}>
          <GdIcon name="off" use="listStatus" color={c.ink2} />
        </View>
        <Text style={[gdText('chartNotePill', 'desktop'), { color: c.ink2, flexShrink: 1 }]}>
          {words}
        </Text>
      </GlassDeckRecipe>
    </View>
  );
};
