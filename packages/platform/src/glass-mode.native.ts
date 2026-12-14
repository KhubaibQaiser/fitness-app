import { useThemeName } from 'tamagui';
import {
  tierOf,
  type GlassLook,
  type GlassOverlay,
  type GlassSurfaceKind,
  type GlassTier,
} from '@gymos/ui';
import { useGlassLook } from './blur-look';

/**
 * Native only: the theme mode is read while drawing, because native has no static HTML to hydrate
 * (ADR-0028 Decision 5.3). Web never imports this file: its glass keys on the `<html>` theme class.
 */

/** The app's own light or dark mode (it may differ from the system's), from the nearest theme. */
export const useGlassMode = (): 'light' | 'dark' =>
  useThemeName().startsWith('dark') ? 'dark' : 'light';

/** Everything a native glass surface renders from: its tier, its look now, and the theme mode. */
export const useGlassSurface = (
  surface: GlassSurfaceKind,
  overlay: GlassOverlay,
  blurUnavailable: boolean,
): { tier: GlassTier; look: GlassLook; mode: 'light' | 'dark' } => ({
  tier: tierOf(surface),
  look: useGlassLook(surface, overlay, blurUnavailable),
  mode: useGlassMode(),
});
