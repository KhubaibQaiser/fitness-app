import { useId } from 'react';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { GLASS_TINTS, useGlassDeckMode } from '@gymos/ui';
import type { ClientsLayout } from './clients-layout';
import { clientsNativeStatusVeil } from './clients-native-list';

/**
 * The soft veil over the status bar (owner, 2026-12-20; design.md 3.6, O409 Q7): the sky's veil token, as the
 * `veil` sky draws it, solid over the safe area and fading to clear 12 pt below, so the clock stays legible over
 * rows that pass under it. Over the list, under nothing, and out of reach of touches and assistive technology.
 * A gradient in `react-native-svg`, as the sky's own vignette (`sky-vignette.native.tsx`).
 */
export const ClientsNativeStatusVeil = ({ layout }: { layout: ClientsLayout }) => {
  const id = useId();
  const veil = GLASS_TINTS[useGlassDeckMode()].veil;
  const { height, solidTo } = clientsNativeStatusVeil(layout);
  return (
    <Svg
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      width="100%"
      height={height}
      style={{ position: 'absolute', top: 0, start: 0, end: 0 }}
    >
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={veil} />
          <Stop offset={solidTo} stopColor={veil} />
          <Stop offset="1" stopColor={veil} stopOpacity={0} />
        </LinearGradient>
      </Defs>
      <Rect width="100%" height={height} fill={`url(#${id})`} />
    </Svg>
  );
};
