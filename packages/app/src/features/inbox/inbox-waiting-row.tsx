'use client';

import { View, type DimensionValue } from 'react-native';
import { View as Box } from 'tamagui';
import {
  GD_PARTS_STYLE_HREF,
  GD_RADIUS_ROUND,
  gdPartsWebCss,
  GLASS_DECK_COLORS,
  GLASS_TINTS,
  type GdListLayout,
  type GlassDeckMode,
} from '@gymos/ui';

/**
 * A waiting notice row while the list loads (shared 9.28, design.md 6 state 1): the disc on `field` with an
 * `edge` ring, a name bar 58% × 14, a status bar 36% × 12 and an action bar 28% × 12 (desktop 96 × 12 in the
 * action column), radius 8, breathing (9.8; not under reduced motion). `label`: the waiting group label, a
 * 48 × 12 bar. Hidden from assistive technology.
 */
export const InboxWaitingRow = ({
  layout,
  mode,
  reduced,
  label,
}: {
  layout: GdListLayout;
  mode: GlassDeckMode;
  reduced: boolean;
  label?: boolean;
}) => {
  const breathe = reduced ? 'gd-breathe gd-rm' : 'gd-breathe';
  const field = GLASS_TINTS[mode].field;
  const bar = (width: DimensionValue, height: number, top: number, bottom: number) => (
    <Box
      className={breathe}
      style={{
        width,
        height,
        marginTop: top,
        marginBottom: bottom,
        borderRadius: 8,
        backgroundColor: field,
      }}
    />
  );
  const sheet = (
    <style href={GD_PARTS_STYLE_HREF} precedence="default">
      {gdPartsWebCss()}
    </style>
  );
  if (label === true)
    return (
      <View aria-hidden style={{ height: 36, paddingTop: 14, paddingHorizontal: 12 }}>
        {sheet}
        {bar(48, 12, 2, 2)}
      </View>
    );
  const desktop = layout === 'desktop';
  return (
    <View
      aria-hidden
      style={{
        flexDirection: 'row',
        alignItems: desktop ? 'center' : 'flex-start',
        gap: 12,
        paddingVertical: desktop ? 8 : 14,
        paddingStart: 12,
        paddingEnd: 16,
        minHeight: desktop ? 56 : 92,
      }}
    >
      {sheet}
      <View
        style={{
          width: 40,
          height: 40,
          borderRadius: GD_RADIUS_ROUND,
          backgroundColor: field,
          borderWidth: 1,
          borderColor: GLASS_DECK_COLORS[mode].edge,
        }}
      />
      <View style={{ flex: 1, minWidth: 0 }}>
        {bar('58%', 14, 3, 3)}
        {bar('36%', 12, 5, 3)}
        {desktop ? null : bar('28%', 12, 8, 4)}
      </View>
      {desktop ? (
        <View style={{ marginStart: 12, marginEnd: 4, width: 96 }}>{bar(96, 12, 0, 0)}</View>
      ) : null}
      {desktop ? <View style={{ width: 104 }} /> : null}
    </View>
  );
};
