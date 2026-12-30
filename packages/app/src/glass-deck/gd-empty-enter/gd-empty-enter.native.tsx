import Animated from 'react-native-reanimated';
import type { GdEnterProps } from '../gd-enter-types';
import { useGdEmptyEnter } from './use-gd-empty-enter.native';

/** Native: the empty note's arrival (9.7). Web: `gd-empty-enter.tsx`. */
export const GdEmptyEnter = ({ children, style }: GdEnterProps) => (
  <Animated.View style={[style, useGdEmptyEnter()]}>{children}</Animated.View>
);
