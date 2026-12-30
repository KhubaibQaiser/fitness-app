'use client';

import { Text, View, type TextStyle, type ViewStyle } from 'react-native';
import { GD_DOCK, GD_SIDE_EASE, gdFontFace, gdSideBrandStyle, gdSideTransition } from '@gymos/ui';
import { GdSegmented } from '../gd-segmented/gd-segmented';
import { GdSidebarToggle } from '../gd-sidebar-toggle/gd-sidebar-toggle';
import { GdSpringEnter } from '../gd-spring-enter/gd-spring-enter';
import { GdStill } from '../gd-still';
import { GdDockRing } from './components/gd-dock-ring/gd-dock-ring';
import type { GdDockHref } from './gd-dock-items';
import { useGdDock } from './use-gd-dock';

export type GdDockProps = {
  /** The route that owns the screen: its item is the current page. Null on a screen that is none of the five. */
  active: GdDockHref | null;
  onNavigate: (href: GdDockHref) => void;
  /** False when the dock is only re-seated (the window crossed 1024): no entrance then (9.33). */
  enters?: boolean;
};

// The brand (9.33): 750 20/24 display, -.03em. 750 is a point on the web's variable font; it is drawn only
// in the sidebar, which native does not have, so no native cut is needed.
const BRAND = {
  fontFamily: gdFontFace('display', 650).fontFamily,
  fontWeight: '750',
  fontSize: 20,
  lineHeight: 24,
  letterSpacing: -0.6,
} as unknown as TextStyle;

/**
 * The dock (shared design.md 9.3) and, from 1024, the sidebar it becomes (9.33): one navigation, a segmented
 * control with its own thumb on floating glass. Under 1024 it is centred above the bottom edge; from 1024 it
 * stands 16 from the window's left, top and bottom with the brand over its top padding. It enters 120 ms
 * after the screen's entrance; `GdShell` seats it in the reading order.
 */
export const GdDock = ({ active, onNavigate, enters = true }: GdDockProps) => {
  const { away, compact, moved, place, variant, from, items, c } = useGdDock();
  const sidebar = place.layout === 'sidebar';
  // Re-seated, or taking over from another screen's: it is in place at once, with no move and no fade.
  const Enter = enters ? GdSpringEnter : GdStill;
  const brand = GD_DOCK.sidebar.brand;
  return (
    <>
      {sidebar ? (
        <Enter
          from={from}
          delayMs={GD_DOCK.entranceDelayMs}
          style={{
            position: 'absolute',
            zIndex: brand.zIndex,
            start: brand.start,
            top: brand.top,
            ...(compact ? { pointerEvents: 'none' } : {}),
          }}
        >
          <Text
            aria-hidden
            style={[
              BRAND,
              { color: c.inkSky, ...gdSideBrandStyle(compact) },
              gdSideTransition('opacity', moved) as ViewStyle,
            ]}
          >
            GymOS
          </Text>
        </Enter>
      ) : null}
      <GdDockRing />
      {sidebar ? (
        <GdSidebarToggle Enter={Enter} from={from} delayMs={GD_DOCK.entranceDelayMs} />
      ) : null}
      <View
        role="navigation"
        aria-label="Main"
        aria-hidden={away || undefined}
        {...{
          dataSet: {
            gdNav: 'true',
            ...(away ? { gdAway: 'on' } : {}),
            ...(compact ? { gdCompact: 'on' } : {}),
            ...(moved ? { gdMoving: 'on' } : {}),
          },
        }}
        style={{
          position: 'absolute',
          zIndex: GD_DOCK.zIndex,
          width: place.width,
          ...(sidebar && moved
            ? ({ transition: `width ${GD_SIDE_EASE}` } as unknown as ViewStyle)
            : {}),
          ...(place.layout === 'phone'
            ? { height: place.height, bottom: place.bottom, alignSelf: 'center' }
            : { start: place.inset, top: place.inset, bottom: place.inset }),
        }}
      >
        <Enter from={from} delayMs={GD_DOCK.entranceDelayMs} style={{ flex: 1 }}>
          <GdSegmented
            items={items}
            value={active}
            onChange={(id) => onNavigate(id as GdDockHref)}
            variant={variant}
            semantics="current"
            equal={!sidebar}
            iconOnly={compact}
            label="Main"
          />
        </Enter>
      </View>
    </>
  );
};
