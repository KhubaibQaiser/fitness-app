import Animated from 'react-native-reanimated';
import type { GdSpringEnterProps } from '../gd-enter-types';
import { useGdSpringEnter } from './use-gd-spring-enter.native';

/** Native: children that enter from an offset on the layout spring (the dock, tokens; 9.3, 10.5). */
export const GdSpringEnter = ({ children, style, from, delayMs = 0 }: GdSpringEnterProps) => (
  <Animated.View style={[style, useGdSpringEnter(from, delayMs)]}>{children}</Animated.View>
);
