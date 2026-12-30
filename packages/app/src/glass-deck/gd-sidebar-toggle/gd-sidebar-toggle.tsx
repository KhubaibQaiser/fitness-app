'use client';

import type { ComponentType } from 'react';
import { View, type ViewStyle } from 'react-native';
import { GdIcon, gdSideTransition } from '@gymos/ui';
import type { GdSpringEnterProps } from '../gd-enter-types';
import { GdIconButton } from '../gd-icon-button';
import { useGdSidebarToggle } from './use-gd-sidebar-toggle';

/** The disc is the header button's 28 px seat. */
const SEAT = 28;

export type GdSidebarToggleProps = {
  from: GdSpringEnterProps['from'];
  delayMs?: number;
  /** The dock's entrance box, so the toggle enters with the sidebar and never paints before it (9.33). */
  Enter: ComponentType<GdSpringEnterProps>;
};

/**
 * The compact toggle (9.33): a round icon button in the sidebar's top row, beside the brand when open and
 * alone over the icon column when compact. Its chevron points at the way the sidebar will move.
 */
export const GdSidebarToggle = ({ Enter, from, delayMs }: GdSidebarToggleProps) => {
  const { compact, toggle, name, expanded, tip, ink, place, motion } = useGdSidebarToggle();
  const transition: ViewStyle & { transition?: string } = gdSideTransition('transform', motion);
  return (
    <Enter from={from} {...(delayMs === undefined ? {} : { delayMs })} style={place}>
      <GdIconButton name={name} expanded={expanded} seat={SEAT} tip={tip} onPress={toggle}>
        <View style={[{ transform: [{ rotate: compact ? '-90deg' : '90deg' }] }, transition]}>
          <GdIcon name="down" use="dock" color={ink} />
        </View>
      </GdIconButton>
    </Enter>
  );
};
