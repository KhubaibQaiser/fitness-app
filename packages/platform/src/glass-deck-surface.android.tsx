import { BlurView } from 'expo-blur';
import { useContext } from 'react';
import { StyleSheet } from 'react-native';
import { GLASS_BLUR, GlassSurfaceBase } from '@gymos/ui';
import { BLUR_API } from './blur-android-state.android';
import { GlassTargetContext } from './blur-target-context';
import { useGlassDeckLook } from './glass-deck-look';
import type { GlassDeckSurfaceProps } from './glass-deck-surface-types';
import { useGlassMode } from './glass-mode.native';

export type { GlassDeckSurfaceProps } from './glass-deck-surface-types';

/**
 * Android: from API 31, `expo-blur` over the `GlassTarget` under the same `GlassProvider`, with the
 * blur radius the tuning tokens give (intensity is the radius in px at reduction factor 1, as the
 * Floodlight surface does). Below API 31, or with no mounted target, the surface is solid. Not run on a
 * device yet: see build-log.md.
 */
export const GlassDeckSurface = ({ depth, ...rest }: GlassDeckSurfaceProps) => {
  const mode = useGlassMode();
  const target = useContext(GlassTargetContext)?.target ?? null;
  const look = useGlassDeckLook(!BLUR_API || target === null);
  return (
    <GlassSurfaceBase
      depth={depth}
      look={look}
      behind={
        depth === 'far' || target === null ? null : (
          <BlurView
            blurTarget={target}
            blurMethod="dimezisBlurViewSdk31Plus"
            tint={mode}
            intensity={GLASS_BLUR[depth].px}
            blurReductionFactor={1}
            style={StyleSheet.absoluteFill}
          />
        )
      }
      {...rest}
    />
  );
};
