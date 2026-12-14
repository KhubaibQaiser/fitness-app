import { useContext } from 'react';
import { Platform, useWindowDimensions } from 'react-native';
import { glassBlurPx, glassPaint, type GlassOverlay, type GlassSurfaceKind } from '@gymos/ui';
import { GlassTargetContext } from './blur-target-context';
import { useGlassSurface } from './glass-mode.native';

// Efficient blur needs RenderNode (API 31). Below it the fallback is solid.
export const BLUR_API = typeof Platform.Version === 'number' && Platform.Version >= 31;

/**
 * Android only (`blur-surface.android.tsx`): the blur target, the look, the radius and the tint key.
 * Without a mounted `GlassTarget` under the same `GlassProvider` there is nothing to blur, so the
 * surface is solid: expo-blur would otherwise draw an unblurred tint.
 */
export const useAndroidGlass = (surface: GlassSurfaceKind, overlay: GlassOverlay) => {
  const target = useContext(GlassTargetContext)?.target ?? null;
  const { tier, look, mode } = useGlassSurface(surface, overlay, !BLUR_API || target === null);
  const { width } = useWindowDimensions();
  return {
    target,
    tier,
    look,
    mode,
    blurPx: glassBlurPx(tier, width, mode),
    tint: glassPaint(tier, look).fill,
  };
};
