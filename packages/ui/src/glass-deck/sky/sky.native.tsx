import { Image, StyleSheet, View } from 'react-native';
import grain from '../grain.png';
import { GLASS_TINTS_BASE } from '../tuning';
import { useGlassDeckMode } from '../use-glass-deck-mode';
import { SkyPool } from './components/sky-pool.native';
import { SkyVignette } from './components/sky-vignette.native';
import { GRAIN_TILE_PX, grainTilesPerSide, vignetteHeightPx } from './sky-maths';
import { useSkyScene } from './use-sky-scene.native';

/**
 * Native: the Glass Deck sky from what is installed (`react-native-svg` gradients, a
 * tiled grain PNG), with no Skia and no `expo-linear-gradient` (not installed; see build-log.md).
 * Behind everything and hidden from assistive technology. `veil`: the Clients veil, the base at 62% laid
 * between the pools and the grain in place of the top vignette (clients design.md 3.6); the phone layout at every
 * native width (O409), so `'inbox'` covers the whole screen too. Web: `sky.tsx`.
 */
export const GlassDeckSky = ({ veil = false }: { veil?: boolean | 'inbox' }) => {
  const { width, height, colors, strength, places, pools, radius } = useSkyScene();
  // Not a tuned tint (tuning.ts), so the base value as the prototype draws it.
  const veilColor = GLASS_TINTS_BASE[useGlassDeckMode()].veil;
  const tiles = grainTilesPerSide(width, height);
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[StyleSheet.absoluteFill, { overflow: 'hidden', backgroundColor: colors.base }]}
    >
      <SkyPool
        x={places.sun.x}
        y={places.sun.y}
        radius={radius}
        color={pools.sun}
        opacity={strength.poolA}
      />
      <SkyPool
        x={places.cool.x}
        y={places.cool.y}
        radius={radius}
        color={pools.cool}
        opacity={strength.poolA}
      />
      {veil === false ? (
        <SkyVignette width={width} height={vignetteHeightPx(width)} vig={colors.vig} />
      ) : (
        <View testID="sky-veil" style={[StyleSheet.absoluteFill, { backgroundColor: veilColor }]} />
      )}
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
