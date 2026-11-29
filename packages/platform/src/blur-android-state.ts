import { useContext } from 'react';
import { Platform, useWindowDimensions } from 'react-native';
import { glassBlurPx, glassPaint, type GlassOverlay, type GlassSurfaceKind } from '@gymos/ui';
import { useGlassSurface } from './blur-look';
import { GlassTargetContext } from './blur-target-context';

// Efficient blur needs RenderNode (API 31). Below it the fallback is solid.
const BLUR_API = typeof Platform.Version === 'number' && Platform.Version >= 31;

/**
 * Android only (`blur-surface.android.tsx`): the blur target, the look, the radius and the tint key.
 * Without a mounted `GlassTarget` under the same `GlassProvider` there is nothing to blur, so the
 * surface is solid: expo-blur would otherwise draw an unblurred tint.
 */
export const useAndroidGlass = (surface: GlassSurfaceKind, overlay: GlassOverlay) => {
  const glass = useContext(GlassTargetContext);
  const ready = glass?.ready ?? false;
  const { tier, look, mode } = useGlassSurface(surface, overlay, !BLUR_API || !ready);
  const { width } = useWindowDimensions();
  return {
    target: ready ? (glass?.target ?? null) : null,
    tier,
    look,
    mode,
    blurPx: glassBlurPx(tier, width, mode),
    tint: glassPaint(tier, look).fill,
  };
};
