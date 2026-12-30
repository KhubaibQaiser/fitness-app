import { Text, type ViewStyle } from 'react-native';
import Animated, { type AnimatedStyle } from 'react-native-reanimated';
import { GdIcon, type GdBreakpoint, type GdIconName } from '@gymos/ui';
import { gdText } from '../../../../glass-deck/gd-text';

export type TodayDragStampProps = {
  label: string;
  icon: GdIconName;
  /** The arrow after the words (act) or the icon before them (skip). */
  iconAfter: boolean;
  fill: string;
  ink: string;
  ring: string;
  shadow: string;
  bp: GdBreakpoint;
  place: ViewStyle;
  /** The drag's progress as opacity, written on the UI thread. */
  shown: AnimatedStyle<ViewStyle>;
};

/**
 * Native drag stamp (design.md 3.9): a flat pill, padding 8 12, radius 12, 16/20 650, gap 8, no blur. Its
 * opacity is the drag's progress, frame by frame, and cuts to 0 on release. Web: `today-drag-stamp.tsx`.
 */
export const TodayDragStamp = ({
  label,
  icon,
  iconAfter,
  fill,
  ink,
  ring,
  shadow,
  bp,
  place,
  shown,
}: TodayDragStampProps) => (
  <Animated.View
    pointerEvents="none"
    accessibilityElementsHidden
    importantForAccessibility="no-hide-descendants"
    style={[
      {
        position: 'absolute',
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        paddingVertical: 8,
        paddingHorizontal: 12,
        borderRadius: 12,
        backgroundColor: fill,
        boxShadow: `inset 0 0 0 1px ${ring}, ${shadow}`,
      },
      place,
      shown,
    ]}
  >
    {iconAfter ? null : <GdIcon name={icon} color={ink} />}
    <Text style={[gdText('dragStamp', bp), { color: ink }]}>{label}</Text>
    {iconAfter ? <GdIcon name={icon} color={ink} /> : null}
  </Animated.View>
);
