import { useId } from 'react';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';
import { gdSvgPaint } from './gd-svg-paint';

/**
 * The bloom's disc (9.5): a radial glow, the light colour at its centre to transparent at its edge, drawn
 * 2.4 times the ring's diameter and centred on it. Opacity is the caller's (0 at rest).
 */
export const GdRingBloom = ({ diameter, color }: { diameter: number; color: string }) => {
  const id = useId();
  const size = diameter * 2.4;
  return (
    <Svg
      width={size}
      height={size}
      pointerEvents="none"
      style={{ position: 'absolute', top: -diameter * 0.7, start: -diameter * 0.7 }}
    >
      <Defs>
        <RadialGradient id={id} cx="50%" cy="50%" r="50%">
          <Stop offset={0} {...gdSvgPaint({ stopColor: color })} />
          <Stop offset={1} {...gdSvgPaint({ stopColor: color })} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Circle cx={size / 2} cy={size / 2} r={size / 2} fill={`url(#${id})`} />
    </Svg>
  );
};
