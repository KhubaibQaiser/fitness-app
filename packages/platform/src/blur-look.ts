'use client';

import type { ReactNode } from 'react';
import type { YStackProps } from 'tamagui';
import {
  isSolidUnder,
  resolveGlassLook,
  type GlassLook,
  type GlassOverlay,
  type GlassSurfaceKind,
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
