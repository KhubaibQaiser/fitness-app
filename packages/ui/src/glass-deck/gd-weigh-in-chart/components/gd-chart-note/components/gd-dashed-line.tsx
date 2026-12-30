import Svg, { Line } from 'react-native-svg';
import { gdSvgPaint } from '../../../../gd-svg-paint';

/**
 * The no-data line: 1 px dashed across the full width at mid-height. The doc gives no dash and gap lengths
 * for native (open point 30), so this draws 4 and 4 and the build log records it.
 */
export const GdDashedLine = ({ color, opacity }: { color: string; opacity: number }) => (
  <Svg
    style={{ position: 'absolute', start: 0, end: 0, top: '50%' }}
    width="100%"
    height={1}
    pointerEvents="none"
  >
    <Line
      x1="0"
      y1="0.5"
      x2="100%"
      y2="0.5"
      {...gdSvgPaint({ stroke: color })}
      strokeWidth={1}
      strokeDasharray="4 4"
      opacity={opacity}
    />
  </Svg>
);
