import { BlurView } from 'expo-blur';
import { StyleSheet } from 'react-native';
import { YStack } from 'tamagui';
import { useAndroidGlass } from './blur-android-state.android';
import type { GlassSurfaceProps } from './blur-look';
import { GlassSolid } from './blur-solid';

export type { GlassSurfaceProps } from './blur-look';

/**
 * Android glass: from API 31, `expo-blur` over the `GlassTarget` under the same `GlassProvider`, under
 * the token tint, so the legibility numbers hold. Below API 31, or with no mounted target, it is the
 * solid `glass.fallback`, never an unblurred tint.
 */
export const GlassSurface = ({ surface, overlay, children, ...rest }: GlassSurfaceProps) => {
  const { target, tier, look, mode, blurPx, tint } = useAndroidGlass(surface, overlay);
  if (look !== 'glass' || tier === 'scrim' || target === null)
    return (
      <GlassSolid tier={tier} look={look} {...rest}>
        {children}
      </GlassSolid>
    );
  return (
    <YStack overflow="hidden" borderWidth={1} borderColor="$glassBorder" {...rest}>
      {/* Radius is intensity over the reduction factor, in px. The mode tint only nudges the backdrop toward the token tint. */}
      <BlurView
        blurTarget={target}
        blurMethod="dimezisBlurViewSdk31Plus"
        tint={mode}
        intensity={blurPx}
        blurReductionFactor={1}
        style={StyleSheet.absoluteFill}
      />
      <YStack style={StyleSheet.absoluteFill} backgroundColor={`$${tint}`} />
      {children}
    </YStack>
  );
};
