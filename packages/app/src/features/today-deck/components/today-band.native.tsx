import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

/**
 * Native: a band of light, `linear-gradient(100deg, transparent, color mid%, transparent)`, drawn as an SVG
 * gradient across its box (the turn's glints, 5.6, and the done sweep, 5.7). The 100° angle is drawn as a
 * level gradient, near enough on a band this narrow.
 */
export const TodayBand = ({ id, color, mid }: { id: string; color: string; mid: number }) => (
  <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none">
    <Defs>
      <LinearGradient id={id} x1="0" y1="0" x2="1" y2="0.18">
        <Stop offset="0" stopColor={color} stopOpacity={0} />
        <Stop offset={String(mid)} stopColor={color} stopOpacity={1} />
        <Stop offset="1" stopColor={color} stopOpacity={0} />
      </LinearGradient>
    </Defs>
    <Rect width="100" height="100" fill={`url(#${id})`} />
  </Svg>
);
