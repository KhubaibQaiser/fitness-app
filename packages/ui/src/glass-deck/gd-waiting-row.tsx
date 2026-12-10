'use client';

import { View } from 'tamagui';
import { useReducedMotion } from '../motion/use-reduced-motion';
import { GLASS_DECK_COLORS } from './colors';
import { GD_LIST, gdRowHeight, type GdListLayout } from './gd-list-logic';
import { GD_PARTS_STYLE_HREF, gdPartsWebCss } from './gd-parts-web-css';
import { GD_RADIUS_ROUND } from './radii';
import { GLASS_TINTS } from './tuning';
import { useGlassDeckMode } from './use-glass-deck-mode';

/**
 * Web waiting row (9.16, O200): the disc on `field` with an `edge` ring and no initials, a name bar 58% wide
 * by 14 and a status bar 36% by 12, radius 7, both breathing (9.8; not under reduced motion, and not when
 * `still`: the rows of a page that failed), and no figure.
 * Hidden from assistive technology. Native: `gd-waiting-row.native.tsx`.
 */
export const GdWaitingRow = ({
  layout,
  still = false,
}: {
  layout: GdListLayout;
  still?: boolean;
}) => {
  const mode = useGlassDeckMode();
  const reduced = useReducedMotion();
  // A bar with no class keeps its full opacity.
  const breathe = still ? '' : reduced ? 'gd-breathe gd-rm' : 'gd-breathe';
  const field = GLASS_TINTS[mode].field;
  const w = GD_LIST.waiting;
  const r = GD_LIST.row;
  return (
    <View
      aria-hidden
      style={{
        height: gdRowHeight(layout),
        flexDirection: 'row',
        alignItems: 'center',
        gap: r.gap,
        paddingStart: r.padStart,
        paddingEnd: r.padEnd,
      }}
    >
      <style href={GD_PARTS_STYLE_HREF} precedence="default">
        {gdPartsWebCss()}
      </style>
      <View
        style={{
          width: r.disc,
          height: r.disc,
          borderRadius: GD_RADIUS_ROUND,
          backgroundColor: field,
          borderWidth: 1,
          borderColor: GLASS_DECK_COLORS[mode].edge,
        }}
      />
      <View style={{ flex: 1, minWidth: 0 }}>
        <View
          className={breathe}
          style={{
            width: `${w.nameWidth * 100}%`,
            height: w.nameHeight,
            marginVertical: w.nameGap,
            borderRadius: w.radius,
            backgroundColor: field,
          }}
        />
        <View
          className={breathe}
          style={{
            width: `${w.statusWidth * 100}%`,
            height: w.statusHeight,
            marginTop: w.statusTop,
            marginBottom: w.statusBottom,
            borderRadius: w.radius,
            backgroundColor: field,
          }}
        />
      </View>
    </View>
  );
};
