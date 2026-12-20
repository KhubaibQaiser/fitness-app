import { Text, View } from 'react-native';
import { GdIcon } from '@gymos/ui';
import { GdPressable } from '../../glass-deck/gd-pressable';
import type { ToolsNativeLook } from './use-tools-native-look.native';

/**
 * Native: a link row in the guides panel (Tools 5.11, shared 9.32): the title 500 16/20 `ink`, its line 400
 * 12/16 `ink-2` and the `rightArrow` at the end; 52 tall at least, 8 past the words on each side; `rule` draws
 * the line over the first row. The press is 9.2's.
 */
export const ToolsNativeLinkRow = ({
  look,
  title,
  subtitle,
  rule = false,
  onPress,
}: {
  look: ToolsNativeLook;
  title: string;
  subtitle: string;
  rule?: boolean;
  onPress: () => void;
}) => (
  <View style={{ marginHorizontal: -8 }}>
    {rule ? (
      <View
        style={{
          position: 'absolute',
          top: 0,
          start: 8,
          end: 8,
          borderTopWidth: 1,
          borderTopColor: look.c.rule,
        }}
      />
    ) : null}
    <GdPressable
      accessibilityRole="link"
      onPress={onPress}
      contentStyle={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        minHeight: 52,
        paddingVertical: 6,
        paddingHorizontal: 8,
        borderRadius: 12,
      }}
    >
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={look.rowLabel}>{title}</Text>
        <Text style={look.rowSmall}>{subtitle}</Text>
      </View>
      <GdIcon name="rightArrow" color={look.c.ink2} />
    </GdPressable>
  </View>
);
