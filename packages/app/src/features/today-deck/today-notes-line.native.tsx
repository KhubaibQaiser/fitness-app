import { View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

/**
 * Native: the earlier notes' timeline (design.md 3.7), a 1 px `rule` line fading out over its last 30%,
 * drawn as an SVG gradient. Web: `today-notes-line.tsx`.
 */
export const TodayNotesLine = ({ color }: { color: string }) => (
  <View style={{ position: 'absolute', start: 3, top: 12, bottom: 0, width: 1 }}>
    <Svg width="100%" height="100%" viewBox="0 0 1 100" preserveAspectRatio="none">
      <Defs>
        <LinearGradient id="gd-notes-line" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0.7" stopColor={color} stopOpacity={1} />
          <Stop offset="1" stopColor={color} stopOpacity={0} />
        </LinearGradient>
      </Defs>
      <Rect width="1" height="100" fill="url(#gd-notes-line)" />
    </Svg>
  </View>
);
