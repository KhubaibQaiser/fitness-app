'use client';

import { forwardRef } from 'react';
import { Text, View, type ViewStyle } from 'react-native';
import { GdIcon, type GdBreakpoint, type GdIconName } from '@gymos/ui';
import { gdText } from '../../glass-deck/gd-text';
import type { ViewHandle } from './today-view-handle';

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
};

/**
 * A drag stamp (design.md 3.9): a flat pill, padding 8 12, radius 12, 16/20 650, gap 8, no blur. Its
 * opacity follows drag progress frame by frame, set on the element by the drag, and cuts to 0 on release.
 */
export const TodayDragStamp = forwardRef<ViewHandle, TodayDragStampProps>(
  ({ label, icon, iconAfter, fill, ink, ring, shadow, bp, place }, ref) => (
    <View
      ref={ref}
      pointerEvents="none"
      aria-hidden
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
          opacity: 0,
        },
        place,
      ]}
    >
      {iconAfter ? null : <GdIcon name={icon} color={ink} />}
      <Text style={[gdText('dragStamp', bp), { color: ink }]}>{label}</Text>
      {iconAfter ? <GdIcon name={icon} color={ink} /> : null}
    </View>
  ),
);
TodayDragStamp.displayName = 'TodayDragStamp';
