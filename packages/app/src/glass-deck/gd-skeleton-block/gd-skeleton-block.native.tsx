import Animated from 'react-native-reanimated';
import { useGdBreath } from '../use-gd-breath.native';
import type { GdSkeletonBlockProps } from './gd-skeleton-block-types';
import { useGdSkeletonFill } from './use-gd-skeleton-fill';

/** Native: a skeleton block (9.8), `field` fill, radius 8, breathing. It is decoration. */
export const GdSkeletonBlock = ({ width, height, round }: GdSkeletonBlockProps) => (
  <Animated.View
    accessibilityElementsHidden
    importantForAccessibility="no-hide-descendants"
    style={[
      { ...(width === undefined ? {} : { width }), height },
      useGdSkeletonFill(round),
      useGdBreath(),
    ]}
  />
);
