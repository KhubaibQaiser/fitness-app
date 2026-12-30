import { StyleSheet, View } from 'react-native';
import { GlassLayers } from '../glass-deck-recipe/glass-layers.native';
import { glassDeckSpec } from '../glass-spec';
import { boxShadowOf, insetRing } from '../native-styles';
import { useBoxSize } from '../use-box-size';
import { useGlassDeckMode } from '../use-glass-deck-mode';
import type { GlassSurfaceBaseProps } from './glass-surface-base-types';

/**
 * Native: one glass surface. An outer view carries the shadow (no clip, so the shadow shows); an inner
 * view clips the blur, the tint, the sheen and the light edge to the radius; the plain 1 px edge is
 * drawn last, over the blur, which would otherwise hide it. Web: `glass-surface-base.tsx`.
 */
export const GlassSurfaceBase = ({
  depth,
  look,
  tint,
  radius,
  ring,
  behind,
  children,
  style,
}: GlassSurfaceBaseProps) => {
  const spec = glassDeckSpec(depth, useGlassDeckMode(), look, tint);
  const { size, onLayout } = useBoxSize();
  return (
    <View
      style={[{ borderRadius: radius, boxShadow: boxShadowOf(spec.shadow) }, style]}
      onLayout={onLayout}
    >
      <View
        style={[StyleSheet.absoluteFill, { borderRadius: radius, overflow: 'hidden' }]}
        pointerEvents="none"
      >
        {spec.blur === null ? null : behind}
        <View style={[StyleSheet.absoluteFill, { backgroundColor: spec.fill }]} />
        {size === null ? null : (
          <GlassLayers spec={spec} width={size.width} height={size.height} radius={radius} />
        )}
      </View>
      {children}
      <View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          { borderRadius: radius, boxShadow: [insetRing(ring?.color ?? spec.edge, ring?.width)] },
        ]}
      />
    </View>
  );
};
