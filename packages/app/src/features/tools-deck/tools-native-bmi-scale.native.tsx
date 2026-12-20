import { Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { BMI_BANDS } from './tools-results';
import type { ToolsNativeLook } from './use-tools-native-look.native';
import { useToolsNativeMarker } from './use-tools-native-marker.native';

const CUTS = [18.5, 25, 30] as const;
/** 4% of the width per BMI unit, from 15 (shared 9.38). */
const at = (bmi: number) => (bmi - 15) * 0.04;

/**
 * Native: the BMI band scale (shared 9.38): 38 tall, 6 below the line above; four 6 px bands at the pool
 * strength, each 1 px in from its cut points; the cut points under the gaps; the 18 px marker that glides.
 * Hidden from VoiceOver (the hero says the BMI). Web: `tools-bmi-scale.tsx`.
 */
export const ToolsNativeBmiScale = ({
  look,
  marker,
  reduced,
}: {
  look: ToolsNativeLook;
  marker: number | null;
  reduced: boolean;
}) => {
  const mk = useToolsNativeMarker(marker, reduced);
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      onLayout={mk.onLayout}
      // Drawn once its width is known, so no frame shows the bands at nothing and the cuts piled up.
      style={{ height: 38, marginTop: 6, opacity: mk.width === 0 ? 0 : 1 }}
    >
      {BMI_BANDS.map((b) => (
        <View
          key={b.name}
          testID="tools-bmi-band"
          style={{
            position: 'absolute',
            top: 8,
            height: 6,
            borderRadius: 3,
            opacity: look.needA,
            start: at(b.from) * mk.width + 1,
            width: (at(b.to) - at(b.from)) * mk.width - 2,
            backgroundColor: look.c[b.tone],
          }}
        />
      ))}
      {CUTS.map((cut) => (
        <Text
          key={cut}
          style={[
            look.ends,
            {
              position: 'absolute',
              top: 22,
              start: at(cut) * mk.width,
              transform: [{ translateX: '-50%' }],
            },
          ]}
        >
          {cut}
        </Text>
      ))}
      {/* The 4 px halo of `lens` at 16% is a disc behind the marker, so no colour is mixed by hand. */}
      <Animated.View
        testID="tools-bmi-marker"
        style={[
          { position: 'absolute', top: -2, width: 26, height: 26, marginStart: -13 },
          mk.style,
        ]}
      >
        <View
          style={{
            position: 'absolute',
            inset: 0,
            borderRadius: 13,
            backgroundColor: look.c.lens,
            opacity: 0.16,
          }}
        />
        <View
          style={{
            position: 'absolute',
            top: 4,
            start: 4,
            width: 18,
            height: 18,
            borderRadius: 9,
            backgroundColor: look.c.lens,
            boxShadow: [
              {
                offsetX: 0,
                offsetY: 4,
                blurRadius: 10,
                spreadDistance: -4,
                color: 'rgba(0,0,0,.45)',
              },
            ],
          }}
        />
      </Animated.View>
    </View>
  );
};
