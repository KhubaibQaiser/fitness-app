import { Text, View, type TextStyle } from 'react-native';
import { gdFontFace, GdIcon, type GdIconName } from '@gymos/ui';
import type { DeckWeighIn } from './today-deck-data';

const DIR: Record<DeckWeighIn['dir'], { icon: GdIconName; words: string }> = {
  up: { icon: 'ne', words: 'up on the week before' },
  down: { icon: 'se', words: 'down on the week before' },
  flat: { icon: 'flat', words: 'level with the week before' },
};

const KG = { fontFamily: gdFontFace('ui', 500).fontFamily };

/**
 * Native: one earlier weigh-in (design.md 3.7): the date pushed left, a direction glyph then a 20 by 3 bar of
 * how far it moved, the weight. The row is read as one line with the direction in words (the web hides the
 * words visually instead). The web's `min-width: 7ch` has no native unit and is left off. Web:
 * `today-weigh-in-row.tsx`.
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
}) => {
  const kg = `${row.kg.toFixed(1)} kg`;
  return (
    <View
      accessible
      accessibilityLabel={`${row.date}, ${DIR[row.dir].words}, ${kg}`}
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
          style={{
            width: 20,
            height: 3,
            borderRadius: 2,
            backgroundColor: rule,
            overflow: 'hidden',
          }}
        >
          <View style={{ width: `${row.move * 100}%`, height: 3, backgroundColor: ink2 }} />
        </View>
      </View>
      <Text style={[text, KG, { color: ink, textAlign: 'right' }]}>{kg}</Text>
    </View>
  );
};
