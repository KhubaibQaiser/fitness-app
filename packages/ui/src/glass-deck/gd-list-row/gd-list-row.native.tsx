import { Pressable } from 'react-native';
import Animated from 'react-native-reanimated';
import { useGdRow } from '../use-gd-row.native';
import { GdListRowContent } from './components/gd-list-row-content/gd-list-row-content';
import type { GdListRowProps } from './gd-list-row-props';

/** Native list row (shared design.md 9.16). Web: `gd-list-row.tsx`. */
export const GdListRow = ({
  accessibilityLabel,
  onPress,
  arrive = false,
  ...row
}: GdListRowProps) => {
  const { pressableProps, style, hovered } = useGdRow(row.layout, row.selected ?? false, arrive);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      {...pressableProps}
    >
      <Animated.View style={style}>
        <GdListRowContent {...row} hovered={hovered} />
      </Animated.View>
    </Pressable>
  );
};
