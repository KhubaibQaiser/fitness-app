'use client';

import { Text, View, type TextStyle } from 'react-native';
import { GdIcon, type GdIconName } from '@gymos/ui';
import type { DeckWeighIn } from './today-deck-data';
import { webStyle } from './today-motion-style';

const DIR: Record<DeckWeighIn['dir'], { icon: GdIconName; words: string }> = {
  up: { icon: 'ne', words: 'up on the week before' },
  down: { icon: 'se', words: 'down on the week before' },
  flat: { icon: 'flat', words: 'level with the week before' },
};

const SR_ONLY = webStyle({
  position: 'absolute',
  width: 1,
  height: 1,
  overflow: 'hidden',
  clipPath: 'inset(50%)',
  whiteSpace: 'nowrap',
});

/**
 * One earlier weigh-in (design.md 3.7): the date pushed left, a direction glyph then a 20 by 3 bar of how
 * far it moved, the weight. The direction is also said in words for screen readers.
 */
export const TodayWeighInRow = ({
  row,
  first,
  back,
  text,
  ink,
  ink2,
  rule,
}: {
  row: DeckWeighIn;
  first: boolean;
  back: boolean;
  text: TextStyle;
  ink: string;
  ink2: string;
  rule: string;
}) => (
  <View
    style={{
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      minHeight: back ? 30 : 32,
      borderTopWidth: first ? 0 : 1,
      borderTopColor: rule,
    }}
  >
    <Text style={[text, { color: ink2, marginEnd: 'auto' }]}>{row.date}</Text>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
      <GdIcon name={DIR[row.dir].icon} use="badge" color={ink2} />
      <View
        style={{ width: 20, height: 3, borderRadius: 2, backgroundColor: rule, overflow: 'hidden' }}
      >
        <View style={{ width: `${row.move * 100}%`, height: 3, backgroundColor: ink2 }} />
      </View>
      <Text style={SR_ONLY}>{DIR[row.dir].words}</Text>
    </View>
    <Text
      style={[
        text,
        { color: ink, fontWeight: '500', textAlign: 'right' },
        webStyle({ minWidth: '7ch' }),
      ]}
    >
      {`${row.kg.toFixed(1)} kg`}
    </Text>
  </View>
);
