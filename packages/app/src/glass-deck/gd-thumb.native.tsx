import Animated from 'react-native-reanimated';
import { GlassDeckRecipe } from '@gymos/ui';
import type { GdThumbProps } from './gd-thumb-types';
import { useGdThumbTransition } from './use-gd-thumb-transition.native';

/** Native: a segmented control's sliding thumb (9.1) on the control spring. Web: `gd-thumb.tsx`. */
export const GdThumb = ({ place, radius, jump }: GdThumbProps) => {
  const moving = useGdThumbTransition(place, jump);
  return (
    <Animated.View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[{ position: 'absolute', start: 0, top: 0, opacity: place.opacity }, moving]}
    >
      <GlassDeckRecipe recipe="thumb" radius={radius} style={{ flex: 1 }} />
    </Animated.View>
  );
};
