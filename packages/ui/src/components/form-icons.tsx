import { themed, type IconProps } from '@tamagui/helpers-icon';
import { memo, type JSX } from 'react';
import { Circle, Path, Svg, type SvgProps } from 'react-native-svg';

// ponytail: Lucide paths drawn here until F5a's icon set (U4) has minus, chevron-down, circle-alert and the sort arrows.
const lucide = (paths: readonly string[], circle = false) =>
  themed(
    memo(function FormIcon(props: IconProps) {
      const {
        color = 'black',
        size = 24,
        ...rest
      } = props as SvgProps & { color?: string; size?: number };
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
          aria-hidden
          {...rest}
        >
          {circle ? <Circle cx="12" cy="12" r="10" stroke={color} /> : null}
          {paths.map((d) => (
            <Path key={d} d={d} stroke={color} />
          ))}
        </Svg>
      );
    }),
  ) as unknown as ((props: IconProps) => JSX.Element) & { displayName?: string };

export const Minus = lucide(['M5 12h14']);
export const ChevronDown = lucide(['m6 9 6 6 6-6']);
export const CircleAlert = lucide(['M12 8v4', 'M12 16h.01'], true);
export const ArrowUp = lucide(['m5 12 7-7 7 7', 'M12 19V5']);
export const ArrowDown = lucide(['M12 5v14', 'm19 12-7 7-7-7']);
export const CalendarIcon = lucide([
  'M8 2v4',
  'M16 2v4',
  'M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z',
  'M3 10h18',
]);
