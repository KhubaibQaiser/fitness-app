import Animated from 'react-native-reanimated';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { useTodayFade } from '../use-today-fade.native';

/** The phone pool's box against the stage: −14% top, −24% bottom, −34% each side (design.md 3.5). */
const INSET = { top: '-14%', bottom: '-24%', start: '-34%', end: '-34%' } as const;

/**
 * Native: one kind's round pool of light, `radial-gradient(closest-side, pcm, transparent)` drawn as an SVG
 * radial gradient stretched to the box, crossfading over 500 ms `linear` (3.5).
 */
export const TodayLightPool = ({
  id,
  color,
  opacity,
  reduced,
}: {
  id: string;
  color: string;
  opacity: number;
  reduced: boolean;
}) => (
  <Animated.View
    style={[{ position: 'absolute', ...INSET }, useTodayFade(opacity, reduced, 500, 'linear')]}
  >
    <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none">
      <Defs>
        <RadialGradient id={id} cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor={color} stopOpacity={1} />
          <Stop offset="1" stopColor={color} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Rect width="100" height="100" fill={`url(#${id})`} />
    </Svg>
  </Animated.View>
);
