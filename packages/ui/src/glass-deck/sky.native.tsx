import { Image, StyleSheet, View } from 'react-native';
import grain from './grain.png';
import { vignetteHeightPx } from './sky-maths';
import { SkyPool } from './sky-pool.native';
import { SkyVignette } from './sky-vignette.native';
import { useSkyScene } from './use-sky-scene.native';

/**
 * Native: the Glass Deck sky from what is installed (`react-native-svg` gradients, Reanimated drift, a
 * tiled grain PNG), with no Skia and no `expo-linear-gradient` (not installed; see build-log.md).
 * Behind everything and hidden from assistive technology. Web: `sky.tsx`.
 */
export const GlassDeckSky = () => {
  const { width, colors, strength, places, pools, radius, vmax } = useSkyScene();
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[StyleSheet.absoluteFill, { overflow: 'hidden', backgroundColor: colors.base }]}
    >
      <SkyPool
        pool="sun"
        x={places.sun.x}
        y={places.sun.y}
        radius={radius}
        vmax={vmax}
        color={pools.sun}
        opacity={strength.poolA}
      />
      <SkyPool
        pool="cool"
        x={places.cool.x}
        y={places.cool.y}
        radius={radius}
        vmax={vmax}
        color={pools.cool}
        opacity={strength.poolA}
      />
      <SkyVignette width={width} height={vignetteHeightPx(width)} vig={colors.vig} />
      <Image
        source={grain}
        resizeMode="repeat"
        style={[StyleSheet.absoluteFill, { opacity: strength.grainA }]}
      />
    </View>
  );
};
