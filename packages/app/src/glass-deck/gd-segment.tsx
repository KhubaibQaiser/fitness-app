'use client';

import { useState } from 'react';
import type { LayoutChangeEvent, TextStyle } from 'react-native';
import { StyleSheet, Text } from 'react-native';
import { GD_MS, GdIcon, type GdIconName, type GdSegmentedVariant } from '@gymos/ui';
import { GdPressable } from './gd-pressable';
import { GdSegmentCount } from './gd-segment-count';
import { useGdSegment } from './use-gd-segment';

// The label colour fades over 140 ms `linear` on web; `transition` is not a React Native style, native ignores it.
const FADE = { transition: `color ${GD_MS.fade}ms linear` } as unknown as TextStyle;

export type GdSegmentProps = {
  variant: GdSegmentedVariant;
  label: string;
  /** Beside the label, in `ink-2` at 500. */
  count?: string;
  icon?: GdIconName;
  /** The accessible name, when it must say more than the label and count. */
  name?: string;
  active: boolean;
  /** `pressed` for a filter, `current` for the dock's page. */
  semantics: 'pressed' | 'current';
  /** Equal widths (`flex: 1 1 0`): the tabs and the phone dock. */
  equal: boolean;
  /** Side padding and inner gap: the variant's, or the screen's override. */
  padX: number;
  gap: number;
  /** Takes its label's width plus a share of the rest (`flex: 1 1 auto`): the chips. */
  grow: boolean;
  labelSize: number | undefined;
  countHidden: boolean;
  onPress: () => void;
  onLayout: (e: LayoutChangeEvent) => void;
};

/** One button of a segmented control (9.1): `ink` at 650 when active, else `ink-2` at 500; hover turns it `ink`. */
export const GdSegment = ({
  variant,
  label,
  count,
  icon,
  name,
  active,
  semantics,
  equal,
  padX,
  gap,
  grow,
  labelSize,
  countHidden,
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
  const size = labelSize === undefined ? null : { fontSize: labelSize, lineHeight: labelSize };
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
      {...(name === undefined ? {} : { 'aria-label': name })}
      hitSlopY={spec.hitSlopY}
      onPress={onPress}
      onLayout={onLayout}
      style={equal ? { flex: 1 } : grow ? { flexGrow: 1 } : {}}
      contentStyle={{
        // A dock button stacks its icon over its label at every width (today.html `.dock button`); a tab
        // puts its count after its label. The track's own direction does not decide it.
        flexDirection: icon === undefined ? 'row' : 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap,
        minHeight: spec.buttonMinHeight,
        paddingHorizontal: padX,
        borderRadius: spec.buttonRadius,
      }}
    >
      {icon === undefined ? null : <GdIcon name={icon} use="dock" color={color} />}
      <Text style={[labelStyle, { color }, size, FADE]} numberOfLines={1}>
        {label}
      </Text>
      {count === undefined ? null : (
        <GdSegmentCount
          count={count}
          rolls={variant === 'chips'}
          style={
            StyleSheet.flatten([
              countStyle,
              size,
              { color: countColor, opacity: countHidden ? 0 : 1 },
            ]) as TextStyle
          }
        />
      )}
    </GdPressable>
  );
};
