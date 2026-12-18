import { BlurView } from 'expo-blur';
import { GlassView } from 'expo-glass-effect';
import { StyleSheet } from 'react-native';
import { YStack } from 'tamagui';
import { hasLiquidGlass, IOS_MATERIAL } from './blur-ios-material';
import type { GlassSurfaceProps } from './blur-look';
import { GlassSolid } from './blur-solid';
import { useGlassSurface } from './glass-mode.native';

export type { GlassSurfaceProps } from './blur-look';

/**
 * iOS glass: `GlassView` (Liquid Glass) on iOS 26, the `expo-blur` system material before it. Reduce
 * Transparency, darker colours, "Solid bars" and the layer budget switch it to `GlassSolid`. The palette
 * scrim is web-only glass (tokens.md §9.1), so here it is the plain scrim.
 */
export const GlassSurface = ({ surface, overlay, children, ...rest }: GlassSurfaceProps) => {
  const { tier, look, mode } = useGlassSurface(surface, overlay, false);
  if (look !== 'glass' || tier === 'scrim')
    return (
      <GlassSolid tier={tier} look={look} {...rest}>
        {children}
      </GlassSolid>
    );
  return (
    <YStack overflow="hidden" {...rest}>
      {hasLiquidGlass() ? (
        <GlassView glassEffectStyle="regular" colorScheme={mode} style={StyleSheet.absoluteFill} />
      ) : (
        <BlurView tint={IOS_MATERIAL[tier][mode]} intensity={100} style={StyleSheet.absoluteFill} />
      )}
      {children}
    </YStack>
  );
};
