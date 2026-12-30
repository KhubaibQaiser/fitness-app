'use client';

import type { ViewStyle } from 'react-native';
import { View } from 'tamagui';
import { GlassDeckVarsStyle } from '../glass-deck-recipe/glass-deck-vars-style';
import { GD_GLASS_CLASS, GD_GLASS_STYLE_HREF, glassDeckWebCss } from '../glass-web-css';
import type { GlassSurfaceBaseProps } from './glass-surface-base-types';

const ringStyle = (ring: GlassSurfaceBaseProps['ring']): ViewStyle =>
  ring === undefined
    ? {}
    : { boxShadow: `inset 0 0 0 ${ring.width}px ${ring.color},var(--gd-shadow-now)` };

/**
 * Web: one glass surface (shared design.md section 4). `backdrop-filter`, the tint, sheen, edge, shadow,
 * light edge and every fallback are in the stylesheet, which reads the tuning tokens. Native: the same
 * file with a `.native.tsx` extension, which takes the blur from the platform package.
 */
export const GlassSurfaceBase = ({
  depth,
  look,
  tint,
  radius,
  ring,
  className,
  children,
  style,
}: GlassSurfaceBaseProps) => (
  <View
    className={className === undefined ? GD_GLASS_CLASS : `${GD_GLASS_CLASS} ${className}`}
    data-gd-depth={depth}
    data-gd-look={look}
    data-gd-tint={tint}
    style={{ borderRadius: radius, ...ringStyle(ring), ...style }}
  >
    <GlassDeckVarsStyle />
    <style href={GD_GLASS_STYLE_HREF} precedence="default">
      {glassDeckWebCss()}
    </style>
    {children}
  </View>
);
