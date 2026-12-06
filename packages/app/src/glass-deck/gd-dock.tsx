'use client';

import { View } from 'react-native';
import { GD_DOCK } from '@gymos/ui';
import { GD_DOCK_ITEMS } from './gd-dock-items';
import { GdSegmented } from './gd-segmented';
import { GdSpringEnter } from './gd-spring-enter';
import { useGdDock } from './use-gd-dock';

export type GdDockProps = {
  /** The route that owns the screen: its item is the current page. */
  active: (typeof GD_DOCK_ITEMS)[number]['id'];
  onNavigate: (href: (typeof GD_DOCK_ITEMS)[number]['id']) => void;
};

/**
 * The dock (shared design.md 9.3): floating glass, a segmented control with its own thumb. Place it inside
 * the screen's own box; it floats above the content at z-index 20, centred above the bottom edge on the
 * phone, at the left edge and centred vertically on desktop. It enters 120 ms after the screen's entrance.
 */
export const GdDock = ({ active, onNavigate }: GdDockProps) => {
  const { place, variant, from } = useGdDock();
  const where =
    place.layout === 'phone'
      ? ({ bottom: place.bottom, alignSelf: 'center' } as const)
      : ({ start: place.start, top: '50%', marginTop: -place.height / 2 } as const);
  return (
    <View
      role="navigation"
      aria-label="Main"
      style={{
        position: 'absolute',
        zIndex: GD_DOCK.zIndex,
        width: place.width,
        height: place.height,
        ...where,
      }}
    >
      <GdSpringEnter from={from} delayMs={GD_DOCK.entranceDelayMs} style={{ flex: 1 }}>
        <GdSegmented
          items={GD_DOCK_ITEMS}
          value={active}
          onChange={(id) => onNavigate(id as GdDockProps['active'])}
          variant={variant}
          semantics="current"
          equal={place.layout === 'phone'}
          label="Main"
        />
      </GdSpringEnter>
    </View>
  );
};
