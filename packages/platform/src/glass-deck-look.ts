import { glassDeckLook } from '@gymos/ui';
import type { GlassLook } from '@gymos/ui';
import { useGlassAccessibility } from './reduce-transparency';

/**
 * The look a Glass Deck surface shows now, by the same accessibility rule the Floodlight glass follows
 * (`resolveGlassLook`): high contrast, then Reduce Transparency, "Solid bars" or no blur, then glass.
 */
export const useGlassDeckLook = (blurUnavailable: boolean): GlassLook =>
  glassDeckLook({ ...useGlassAccessibility(), blurUnavailable });
