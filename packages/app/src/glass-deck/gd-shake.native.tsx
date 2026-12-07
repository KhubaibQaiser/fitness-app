import Animated from 'react-native-reanimated';
import type { GdShakeProps } from './gd-shake-types';
import { useGdShake } from './use-gd-shake.native';

/** Native: shakes its children once when `trigger` goes up (shared design.md 9.15). Web: `gd-shake.tsx`. */
export const GdShake = ({ trigger, children, style }: GdShakeProps) => (
  <Animated.View style={[style, useGdShake(trigger)]}>{children}</Animated.View>
);
