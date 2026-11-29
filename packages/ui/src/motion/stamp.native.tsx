'use client';

import Animated from 'react-native-reanimated';
import type { MotionChildrenProps } from './types';
import { useStamp } from './use-stamp.native';

/** Native: the publish stamp on Reanimated. The caller pairs it with `haptic('success')`. */
export const Stamp = ({ children }: MotionChildrenProps) => {
  const style = useStamp();
  return <Animated.View style={[{ alignSelf: 'flex-start' }, style]}>{children}</Animated.View>;
};
