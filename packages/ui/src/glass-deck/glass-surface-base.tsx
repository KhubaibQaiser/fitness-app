'use client';

import type { ViewStyle } from 'react-native';
import { View, type ViewProps } from 'tamagui';
import { GlassDeckVarsStyle } from './glass-deck-vars-style';
import type { GlassSurfaceBaseProps } from './glass-surface-base-types';
import { GD_GLASS_CLASS, GD_GLASS_STYLE_HREF, glassDeckWebCss } from './glass-web-css';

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
    // The mobile typecheck reads this web file too and its Tamagui style type rejects the web style;
    // this package's own typecheck accepts it, so the lint rule sees the cast as unneeded.
    // eslint-disable-next-line @typescript-eslint/no-unnecessary-type-assertion
    style={{ borderRadius: radius, ...ringStyle(ring), ...style } as ViewProps['style']}
  >
    <GlassDeckVarsStyle />
    <style href={GD_GLASS_STYLE_HREF} precedence="default">
      {glassDeckWebCss()}
    </style>
    {children}
  </View>
);
