import { Image, StyleSheet, View } from 'react-native';
import grain from './grain.png';
import { GRAIN_TILE_PX, grainTilesPerSide, vignetteHeightPx } from './sky-maths';
import { SkyPool } from './sky-pool.native';
import { SkyVignette } from './sky-vignette.native';
import { useSkyScene } from './use-sky-scene.native';

/**
 * Native: the Glass Deck sky from what is installed (`react-native-svg` gradients, Reanimated drift, a
 * tiled grain PNG), with no Skia and no `expo-linear-gradient` (not installed; see build-log.md).
 * Behind everything and hidden from assistive technology. Web: `sky.tsx`.
 */
export const GlassDeckSky = () => {
  const { width, height, colors, strength, places, pools, radius, vmax } = useSkyScene();
  const tiles = grainTilesPerSide(width, height);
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
      <View
        style={{
          position: 'absolute',
          top: 0,
          start: 0,
          width: tiles * GRAIN_TILE_PX,
          flexDirection: 'row',
          flexWrap: 'wrap',
          opacity: strength.grainA,
        }}
      >
        {Array.from({ length: tiles * tiles }, (_, i) => (
          <Image key={i} source={grain} style={{ width: GRAIN_TILE_PX, height: GRAIN_TILE_PX }} />
        ))}
      </View>
    </View>
  );
};
