import { useId } from 'react';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { colorAndOpacity } from '../../color-mix';

/** The band across the top: `linear-gradient(vig 46%, transparent)`. */
export const SkyVignette = ({
  width,
  height,
  vig,
}: {
  width: number;
  height: number;
  vig: string;
}) => {
  const id = useId();
  const { color, opacity } = colorAndOpacity(vig);
  return (
    <Svg width={width} height={height} style={{ position: 'absolute' }}>
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={color} stopOpacity={opacity} />
          <Stop offset="0.46" stopColor={color} stopOpacity={opacity} />
          <Stop offset="1" stopColor={color} stopOpacity={0} />
        </LinearGradient>
      </Defs>
      <Rect width={width} height={height} fill={`url(#${id})`} />
    </Svg>
  );
};
