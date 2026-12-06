import { Easing, withSequence, withTiming } from 'react-native-reanimated';
import { segmentDurations, stop } from './gd-keyframes';
import type { GdBezier } from './gd-motion';

/**
 * The CSS-`@keyframes` kind on native (10.10): one `withTiming` per segment, each on the whole curve.
 * `values[0]` is where the caller's value already stands; `values[1..]` are the keyframes after it.
 */
export const withGdSegments = (
  values: readonly number[],
  offsets: readonly number[],
  totalMs: number,
  curve: GdBezier,
) =>
  withSequence(
    ...segmentDurations(totalMs, offsets).map((duration, i) =>
      withTiming(stop(values, i + 1), { duration, easing: Easing.bezier(...curve) }),
    ),
  );
