'use client';

import { useState } from 'react';
import type { LayoutChangeEvent, TextStyle } from 'react-native';
import { StyleSheet, Text, View } from 'react-native';
import {
  GD_MS,
  gdClippedLine,
  GdIcon,
  GdTooltip,
  type GdIconName,
  type GdSegmentedVariant,
} from '@gymos/ui';
import { GdDockBadge } from './gd-dock-badge';
import { GdPressable } from './gd-pressable';
import { GdSegmentCount } from './gd-segment-count';
import { gdSegmentNames, gdSegmentStacked } from './gd-segment-names';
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
  /** A count in a lens (the dock's Inbox, 9.3): on the icon when the button is stacked, at the row's end otherwise. */
  badge?: string | null;
  /** A 12 px `alert` after the label in that tone (Plan 17.6). */
  alert?: 'over' | 'flag';
  /** Not reachable yet: dimmed to .45, `aria-disabled`, and a press does nothing. */
  disabled?: boolean;
  /** A finished step: the 14 px check before the label. */
  done?: boolean;
  dim: boolean;
  /** Pushed to the foot of a column (`margin-top: auto`): the sidebar's Account (9.33). */
  foot: boolean;
  active: boolean;
  /** `pressed` for a filter, `current` for the dock's page. */
  semantics: 'pressed' | 'current' | 'step';
  /** Equal widths (`flex: 1 1 0`): the tabs and the phone dock. */
  equal: boolean;
  /** Side padding and inner gap: the variant's, or the screen's override. */
  padX: number;
  gap: number;
  /** The button's least width, when the screen sets one. */
  minWidth?: number;
  minHeight?: number;
  /** Takes its label's width plus a share of the rest (`flex: 1 1 auto`): the chips. */
  grow: boolean;
  labelSize: number | undefined;
  countHidden: boolean;
  iconOnly: boolean;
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
  badge,
  alert,
  disabled = false,
  done = false,
  dim,
  foot,
  active,
  semantics,
  equal,
  padX,
  gap,
  minWidth,
  minHeight,
  grow,
  labelSize,
  countHidden,
  iconOnly,
  onPress,
  onLayout,
}: GdSegmentProps) => {
  const [hover, setHover] = useState(false);
  const {
    spec,
    color,
    countColor,
    alertColor,
    label: labelStyle,
    count: countStyle,
  } = useGdSegment(variant, active, hover);
  const stacked = gdSegmentStacked(spec.buttonAlign, iconOnly);
  const names = gdSegmentNames(label, name, iconOnly);
  // A chip with nothing in it: its words at half strength; the control, and so its focus ring, stays whole.
  const dimmed = dim ? { opacity: 0.8 } : null;
  const size =
    labelSize === undefined ? null : { fontSize: labelSize, lineHeight: gdClippedLine(labelSize) };
  const button = (
    <GdPressable
      role="button"
      onHoverIn={() => setHover(true)}
      onHoverOut={() => setHover(false)}
      {...(semantics === 'pressed'
        ? { 'aria-pressed': active }
        : active
          ? { 'aria-current': semantics === 'step' ? 'step' : 'page' }
          : {})}
      {...(disabled ? { 'aria-disabled': true } : {})}
      {...(names.ariaLabel === undefined ? {} : { 'aria-label': names.ariaLabel })}
      hitSlopY={spec.hitSlopY}
      onPress={disabled ? () => undefined : onPress}
      onLayout={onLayout}
      // The content fills only a segment its track sizes; a content-sized one keeps its own size (#549).
      fill={equal || grow}
      style={{
        ...(equal ? { flex: 1 } : grow ? { flexGrow: 1 } : foot ? { marginTop: 'auto' } : {}),
        ...(disabled ? { opacity: 0.45 } : {}),
      }}
      contentStyle={{
        // The phone dock stacks its icon over its label; the sidebar's row runs from its start (9.33); a tab
        // puts its count after its label. The track's own direction does not decide it.
        flexDirection: stacked ? 'column' : 'row',
        alignItems: 'center',
        justifyContent: spec.buttonAlign === 'row' && !iconOnly ? 'flex-start' : 'center',
        gap,
        minHeight: minHeight ?? spec.buttonMinHeight,
        ...(minWidth === undefined ? {} : { minWidth }),
        paddingHorizontal: iconOnly ? 0 : padX,
        borderRadius: spec.buttonRadius,
      }}
    >
      {done ? <GdIcon name="check" use="stepCheck" color={color} /> : null}
      {icon === undefined ? null : (
        <View>
          <GdIcon name={icon} use="dock" color={color} />
          {badge === undefined || !stacked ? null : <GdDockBadge badge={badge} onIcon />}
        </View>
      )}
      {iconOnly ? null : (
        <Text style={[labelStyle, { color }, size, FADE, dimmed]} numberOfLines={1}>
          {label}
        </Text>
      )}
      {count === undefined || iconOnly ? null : (
        <GdSegmentCount
          count={count}
          rolls={variant === 'chips'}
          style={
            StyleSheet.flatten([
              countStyle,
              size,
              { color: countColor, opacity: countHidden ? 0 : dim ? 0.8 : 1 },
            ]) as TextStyle
          }
        />
      )}
      {alert === undefined ? null : <GdIcon name="alert" use="mark" color={alertColor[alert]} />}
      {badge === undefined || stacked ? null : <GdDockBadge badge={badge} onIcon={false} />}
    </GdPressable>
  );
  // The compact sidebar's item label (9.33) shows in a tooltip on hover and keyboard focus.
  return names.tip === undefined ? button : <GdTooltip label={names.tip}>{button}</GdTooltip>;
};
