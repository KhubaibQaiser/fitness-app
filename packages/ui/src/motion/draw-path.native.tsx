'use client';

import Animated from 'react-native-reanimated';
import { Path } from 'react-native-svg';
import type { DrawPathProps } from './types';
import { useDrawPath } from './use-draw-path.native';

const AnimatedPath = Animated.createAnimatedComponent(Path);

/** Native: react-native-svg with Reanimated animated props (rulings M4). Place it inside an `<Svg>`. */
export const DrawPath = ({
  d,
  stroke,
  strokeWidth = 2,
  strokeLinecap = 'round',
  strokeLinejoin = 'round',
  animate = true,
}: DrawPathProps) => {
  const { length, animatedProps } = useDrawPath(d, animate);
  return (
    <AnimatedPath
      d={d}
      fill="none"
      stroke={stroke}
      strokeWidth={strokeWidth}
      strokeLinecap={strokeLinecap}
      strokeLinejoin={strokeLinejoin}
      strokeDasharray={[length, length]}
      animatedProps={animatedProps}
    />
  );
};
