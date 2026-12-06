'use client';

import { GlassSurfaceBase } from '@gymos/ui';
import { useGlassDeckLook } from './glass-deck-look';
import type { GlassDeckSurfaceProps } from './glass-deck-surface-types';

export type { GlassDeckSurfaceProps } from './glass-deck-surface-types';

/**
 * Web: a Glass Deck surface per depth (far, mid, near). The blur and every fallback are CSS; JS adds
 * only the "Solid bars" preference. Native: `glass-deck-surface.ios.tsx`, `.android.tsx`.
 */
export const GlassDeckSurface = (props: GlassDeckSurfaceProps) => (
  <GlassSurfaceBase {...props} look={useGlassDeckLook(false)} />
);
