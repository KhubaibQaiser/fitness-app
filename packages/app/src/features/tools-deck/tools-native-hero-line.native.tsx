import type { ReactNode } from 'react';
import { Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { GdIcon, type GdIconName } from '@gymos/ui';
import type { ToolsNativeLook } from './use-tools-native-look.native';
import { useToolsNativePop } from './use-tools-native-pop.native';

/**
 * Native: the line under a hero figure (Tools 5.3's `.hsb`): 400 14/20 `ink-2`, or 500 in its tone with the
 * 16 px icon 2 down, which pops once when it arrives or its tone changes.
 */
export const ToolsNativeHeroLine = ({
  look,
  text,
  icon,
  tone,
  reduced,
  children,
}: {
  look: ToolsNativeLook;
  text?: string | undefined;
  icon: GdIconName | null;
  /** A colour key of the look's palette; `ink2` keeps the plain weight. */
  tone: 'flag' | 'over' | 'ink2' | null;
  reduced: boolean;
  /** Drawn in place of `text` (a rolling figure). */
  children?: ReactNode;
}) => {
  const pop = useToolsNativePop(icon === null ? null : `${icon}${tone ?? ''}`, reduced);
  const color = tone === null ? look.c.ink2 : look.c[tone];
  const weight = tone === null || tone === 'ink2' ? look.line : { ...look.line, ...look.lineTone };
  return (
    <View style={{ flexDirection: 'row', gap: 6, minHeight: 20 }}>
      {icon === null ? null : (
        <Animated.View style={[{ marginTop: 2 }, pop]}>
          <GdIcon name={icon} use="kind" color={color} />
        </Animated.View>
      )}
      {children ?? <Text style={[weight, { color, flex: 1 }]}>{text}</Text>}
    </View>
  );
};
