'use client';

import type { ViewStyle } from 'react-native';
import { View } from 'react-native';
import { GD_MS, gdSpringEasing, GlassDeckRecipe, useReducedMotion } from '@gymos/ui';
import type { GdThumbProps } from './gd-thumb-types';

/**
 * Web: a segmented control's sliding thumb (9.1): `transform`, `width` and `height` over 390 ms on the
 * control spring's curve. No transition on the first layout or a resize, nor under reduced motion
 * (size and position cut). Native: `gd-thumb.native.tsx`.
 */
export const GdThumb = ({ place, radius, jump, fill }: GdThumbProps) => {
  const look = fill === undefined ? { flex: 1 } : { flex: 1, backgroundColor: fill };
  const ease = gdSpringEasing('control');
  const css = (prop: string) => `${prop} ${GD_MS.ui}ms ${ease}`;
  const reduced = useReducedMotion();
  // The opacity fades (a pace that turns custom, Tools 7.5): 240 ms, 120 ms under reduced motion.
  const fade = `opacity ${reduced ? GD_MS.reduced : GD_MS.move}ms ease`;
  const transition =
    jump || reduced ? fade : [css('transform'), css('width'), css('height'), fade].join(', ');
  return (
    <View
      aria-hidden
      pointerEvents="none"
      style={
        {
          position: 'absolute',
          start: 0,
          top: 0,
          width: place.width,
          height: place.height,
          opacity: place.opacity,
          transform: `translate(${place.x}px,${place.y}px)`,
          transition,
        } as unknown as ViewStyle
      }
    >
      <GlassDeckRecipe recipe="thumb" radius={radius} style={look} />
    </View>
  );
};
