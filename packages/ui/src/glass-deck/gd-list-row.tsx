import { Pressable } from 'react-native';
import { View } from 'tamagui';
import { GdListRowContent } from './gd-list-row-content';
import type { GdListRowProps } from './gd-list-row-props';
import { useGdRow } from './use-gd-row';

/**
 * Web list row (shared design.md 9.16): one button. The press and the hover come from `use-gd-row.ts`; the
 * native file is `gd-list-row.native.tsx`. The press ring sits 2 px inside (section 12, the screen's focus style).
 */
export const GdListRow = ({
  accessibilityLabel,
  onPress,
  arrive = false,
  ...row
}: GdListRowProps) => {
  const { ref, pressableProps, style, hovered } = useGdRow(
    row.layout,
    row.selected ?? false,
    arrive,
  );
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      {...pressableProps}
    >
      <View ref={ref as never} style={style}>
        <GdListRowContent {...row} hovered={hovered} />
      </View>
    </Pressable>
  );
};
