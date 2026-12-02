import { themed, type IconProps } from '@tamagui/helpers-icon';
import { memo, type JSX } from 'react';
import { Circle, Path, Svg, type SvgProps } from 'react-native-svg';

// The F6 mock's Account glyph (Lucide's round variant of circle-user).
export const CircleUser: (props: IconProps) => JSX.Element = themed(
  memo(function CircleUser(props: IconProps) {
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
        <Path d="M18 20a6 6 0 0 0-12 0" stroke={color} />
        <Circle cx="12" cy="10" r="4" stroke={color} />
        <Circle cx="12" cy="12" r="10" stroke={color} />
      </Svg>
    );
  }),
);
