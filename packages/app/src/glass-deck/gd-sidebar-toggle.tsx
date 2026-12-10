'use client';

import { View } from 'react-native';
import { GdIcon } from '@gymos/ui';
import { GdIconButton } from './gd-icon-button';
import { useGdSidebarToggle } from './use-gd-sidebar-toggle';

/** The disc is 28 px (the header button's seat) in a 44 px target. */
const SEAT = 28;

/**
 * The compact toggle (9.33): a round icon button centred on the sidebar's right edge, below the brand row.
 * Its chevron points at the way the edge will move.
 */
export const GdSidebarToggle = () => {
  const { compact, toggle, name, expanded, ink, place } = useGdSidebarToggle();
  return (
    <View style={place}>
      <GdIconButton name={name} expanded={expanded} seat={SEAT} onPress={toggle}>
        <View style={{ transform: [{ rotate: compact ? '-90deg' : '90deg' }] }}>
          <GdIcon name="down" use="dock" color={ink} />
        </View>
      </GdIconButton>
    </View>
  );
};
