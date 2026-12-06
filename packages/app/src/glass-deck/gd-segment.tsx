'use client';

import { useState } from 'react';
import type { LayoutChangeEvent, TextStyle } from 'react-native';
import { Text } from 'react-native';
import { GD_MS, GdIcon, type GdIconName, type GdSegmentedVariant } from '@gymos/ui';
import { GdPressable } from './gd-pressable';
import { useGdSegment } from './use-gd-segment';

// The label colour fades over 140 ms `linear` on web; `transition` is not a React Native style, native ignores it.
const FADE = { transition: `color ${GD_MS.fade}ms linear` } as unknown as TextStyle;

export type GdSegmentProps = {
  variant: GdSegmentedVariant;
  label: string;
  /** Beside the label, in `ink-2` at 500. */
  count?: string;
  icon?: GdIconName;
  active: boolean;
  /** `pressed` for a filter, `current` for the dock's page. */
  semantics: 'pressed' | 'current';
  /** Equal widths (`flex: 1 1 0`): the tabs and the phone dock. */
  equal: boolean;
  onPress: () => void;
  onLayout: (e: LayoutChangeEvent) => void;
};

/** One button of a segmented control (9.1): `ink` at 650 when active, else `ink-2` at 500; hover turns it `ink`. */
export const GdSegment = ({
  variant,
  label,
  count,
  icon,
  active,
  semantics,
  equal,
  onPress,
  onLayout,
}: GdSegmentProps) => {
  const [hover, setHover] = useState(false);
  const {
    spec,
    color,
    countColor,
    label: labelStyle,
    count: countStyle,
  } = useGdSegment(variant, active, hover);
  return (
    <GdPressable
      role="button"
      onHoverIn={() => setHover(true)}
      onHoverOut={() => setHover(false)}
      {...(semantics === 'pressed'
        ? { 'aria-pressed': active }
        : active
          ? { 'aria-current': 'page' }
          : {})}
      hitSlopY={spec.hitSlopY}
      onPress={onPress}
      onLayout={onLayout}
      style={equal ? { flex: 1 } : {}}
      contentStyle={{
        flexDirection: spec.direction === 'row' ? 'row' : 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: spec.gap,
        minHeight: spec.buttonMinHeight,
        paddingHorizontal: spec.buttonPadX,
        borderRadius: spec.buttonRadius,
      }}
    >
      {icon === undefined ? null : <GdIcon name={icon} use="dock" color={color} />}
      <Text style={[labelStyle, { color }, FADE]} numberOfLines={1}>
        {label}
      </Text>
      {count === undefined ? null : (
        <Text style={[countStyle, { color: countColor }]}>{count}</Text>
      )}
    </GdPressable>
  );
};
