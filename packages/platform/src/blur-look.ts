'use client';

import type { ReactNode } from 'react';
import { useTheme, useThemeName, type YStackProps } from 'tamagui';
import {
  glassWebCss,
  isSolidUnder,
  resolveGlassLook,
  tierOf,
  type GlassCssKey,
  type GlassLook,
  type GlassOverlay,
  type GlassSurfaceKind,
  type GlassTier,
} from '@gymos/ui';
import { useGlassAccessibility } from './reduce-transparency';

export type GlassSurfaceProps = YStackProps & {
  /** Only these surfaces may be glass (F3 requirement 2). */
  surface: GlassSurfaceKind;
  /**
   * What is open over the chrome; a surface under an overlay's scrim turns solid (O52). Required, so a
   * shell can't forget it and leave the tab bar glass under a sheet's scrim.
   */
  overlay: GlassOverlay;
  children?: ReactNode;
};

/** The look a surface shows now: every accessibility switch, the preference and the layer budget. */
export const useGlassLook = (
  surface: GlassSurfaceKind,
  overlay: GlassOverlay,
  blurUnavailable: boolean,
): GlassLook =>
  resolveGlassLook({
    ...useGlassAccessibility(),
    blurUnavailable,
    underOverlay: isSolidUnder(surface, overlay),
  });

/** The app's own light or dark mode (it may differ from the system's), from the nearest theme. */
export const useGlassMode = (): 'light' | 'dark' =>
  useThemeName().startsWith('dark') ? 'dark' : 'light';

/** Everything a glass surface renders from: its tier, its look now, and the theme mode. */
export const useGlassSurface = (
  surface: GlassSurfaceKind,
  overlay: GlassOverlay,
  blurUnavailable: boolean,
): { tier: GlassTier; look: GlassLook; mode: 'light' | 'dark' } => ({
  tier: tierOf(surface),
  look: useGlassLook(surface, overlay, blurUnavailable),
  mode: useGlassMode(),
});

/** Web: the glass stylesheet over the theme's CSS variables, so it follows the nearest theme. */
export const useGlassCss = (): string => {
  const theme = useTheme();
  return glassWebCss((key: GlassCssKey) => {
    const value: unknown = theme[key]?.get('web');
    if (typeof value !== 'string') throw new Error(`GlassSurface: the theme has no ${key}`);
    return value;
  });
};
