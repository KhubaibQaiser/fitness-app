import Animated from 'react-native-reanimated';
import type { TodayWeekInProps } from './today-week-in';
import { useFadeIn } from './use-fade-in.native';

/** Native: the phone header's week, faded in when the answer brings one (O236). Web: `today-week-in.tsx`. */
export const TodayWeekIn = ({ reduced, children }: TodayWeekInProps) => (
  <Animated.View style={useFadeIn(reduced)}>{children}</Animated.View>
);
