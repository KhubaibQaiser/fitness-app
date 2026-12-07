import { useId } from 'react';
import Animated from 'react-native-reanimated';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { POOL_DRAW_PX, type SKY_DRIFT } from './sky-maths';
import { usePoolDrift } from './use-pool-drift.native';

type Props = {
  pool: keyof typeof SKY_DRIFT;
  /** Centre, in px of the screen. */
  x: number;
  y: number;
  /** Half the `120vmax` across. */
  radius: number;
  vmax: number;
  /** The pool colour, already mixed with white. */
  color: string;
  /** `pool-a`. */
  opacity: number;
};

/**
 * One pool of light: `radial-gradient(closest-side, colour, transparent)` in a circle `120vmax` across. Drawn
 * `POOL_DRAW_PX` square and scaled up by the drift transform, so the bitmap stays small.
 */
export const SkyPool = ({ pool, x, y, radius, vmax, color, opacity }: Props) => {
  const id = useId();
  const style = usePoolDrift(pool, x, y, radius, vmax);
  const size = POOL_DRAW_PX;
  return (
    <Animated.View
      pointerEvents="none"
      style={[{ position: 'absolute', width: size, height: size, opacity }, style]}
    >
      <Svg width={size} height={size}>
        <Defs>
          <RadialGradient id={id} cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={color} stopOpacity={1} />
            <Stop offset="1" stopColor={color} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect width={size} height={size} fill={`url(#${id})`} />
      </Svg>
    </Animated.View>
  );
};
