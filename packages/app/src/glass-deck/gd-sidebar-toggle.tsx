'use client';

import { View } from 'react-native';
import { GdIcon } from '@gymos/ui';
import { GdIconButton } from './gd-icon-button';
import { useGdSidebarToggle } from './use-gd-sidebar-toggle';

/** The disc is the header button's 28 px seat. */
const SEAT = 28;

/**
 * The compact toggle (9.33): a round icon button in the sidebar's top row, beside the brand when open and
 * alone over the icon column when compact. Its chevron points at the way the sidebar will move.
 */
export const GdSidebarToggle = () => {
  const { compact, toggle, name, expanded, tip, ink, place } = useGdSidebarToggle();
  return (
    <View style={place}>
      <GdIconButton name={name} expanded={expanded} seat={SEAT} tip={tip} onPress={toggle}>
        <View style={{ transform: [{ rotate: compact ? '-90deg' : '90deg' }] }}>
          <GdIcon name="down" use="dock" color={ink} />
        </View>
      </GdIconButton>
    </View>
  );
};
