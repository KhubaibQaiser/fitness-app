import { useId } from 'react';
import { View } from 'react-native';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { POOL_DRAW_PX, poolTransform } from '../sky-maths';

type Props = {
  /** Centre, in px of the screen. */
  x: number;
  y: number;
  /** Half the `120vmax` across. */
  radius: number;
  /** The pool colour, already mixed with white. */
  color: string;
  /** `pool-a`. */
  opacity: number;
};

/**
 * One pool of light: `radial-gradient(closest-side, colour, transparent)` in a circle `120vmax` across. Drawn
 * `POOL_DRAW_PX` square and scaled up by a fixed transform; it does not move (ruling O237), so the bitmap stays small.
 */
export const SkyPool = ({ x, y, radius, color, opacity }: Props) => {
  const id = useId();
  const t = poolTransform(x, y, radius);
  const size = POOL_DRAW_PX;
  return (
    <View
      pointerEvents="none"
      style={{
        position: 'absolute',
        width: size,
        height: size,
        opacity,
        transform: [{ translateX: t.translateX }, { translateY: t.translateY }, { scale: t.scale }],
      }}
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
    </View>
  );
};
