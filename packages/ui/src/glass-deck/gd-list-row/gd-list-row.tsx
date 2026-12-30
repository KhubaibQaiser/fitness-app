import { Pressable } from 'react-native';
import { View, type TamaguiElement } from 'tamagui';
import { GD_PARTS_STYLE_HREF, gdPartsWebCss } from '../gd-parts-web-css';
import { useGdRow } from '../use-gd-row';
import { GdListRowContent } from './components/gd-list-row-content/gd-list-row-content';
import type { GdListRowProps } from './gd-list-row-props';

/**
 * Web list row (shared design.md 9.16): one button. The press and the hover come from `use-gd-row.ts`; the
 * native file is `gd-list-row.native.tsx`. The focus ring sits 2 px inside (section 12), from the parts
 * stylesheet, the same on every screen.
 */
export const GdListRow = ({
  accessibilityLabel,
  onPress,
  arrive = false,
  ...row
}: GdListRowProps) => {
  const { ref, pressableProps, style, hovered } = useGdRow<Extract<TamaguiElement, HTMLElement>>(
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
      // `data-gd-row`: the row's focus ring is the parts stylesheet's rule for it (react-native-web's `dataSet`).
      {...{ dataSet: { gdRow: 'true' } }}
    >
      <style href={GD_PARTS_STYLE_HREF} precedence="default">
        {gdPartsWebCss()}
      </style>
      <View ref={ref} style={style}>
        <GdListRowContent {...row} hovered={hovered} />
      </View>
    </Pressable>
  );
};
