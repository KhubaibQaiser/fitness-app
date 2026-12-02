import { themed, type IconProps } from '@tamagui/helpers-icon';
import { memo, type JSX } from 'react';
import { Path, Svg, type SvgProps } from 'react-native-svg';

export const Calendar: (props: IconProps) => JSX.Element = themed(
  memo(function Calendar(props: IconProps) {
    const {
      color = 'black',
      size = 24,
      ...otherProps
    } = props as SvgProps & {
      color?: string;
      size?: number;
    };
    return (
      <Svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        {...otherProps}
      >
        <Path d="M8 2v4" stroke={color} />
        <Path d="M16 2v4" stroke={color} />
        {/* Lucide's rect (x 3, y 4, 18 square, rx 2) as a path: react-native-svg's Rect x and y lint as deprecated. */}
        <Path
          d="M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z"
          stroke={color}
        />
        <Path d="M3 10h18" stroke={color} />
      </Svg>
    );
  }),
);
