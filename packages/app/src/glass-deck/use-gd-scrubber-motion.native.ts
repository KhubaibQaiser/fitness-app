import { useEffect } from 'react';
import {
  Easing,
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { GD_BEZIER, GD_MS, GD_SCRUB, GD_SPRINGS } from '@gymos/ui';

/**
 * Native scrubber motion (9.19): the strip fades over 240 ms; the thumb's width and colour change over 140 ms; the
 * bubble's opacity takes 140 ms and its scale .8 to 1 the control spring. The thumb and bubble ride `thumbY` as it
 * comes. Reduced motion: opacity and colour fade over 120 ms; the thumb's width and the bubble's scale cut.
 */
export const useGdScrubberMotion = (
  { shown, dragging, thumbY }: { shown: boolean; dragging: boolean; thumbY: number },
  colors: { rest: string; drag: string },
  reduced: boolean,
) => {
  const { show, thumb, bubble } = GD_SCRUB;
  const strip = useSharedValue(0);
  const colour = useSharedValue(0);
  const width = useSharedValue(0);
  const pop = useSharedValue(0);
  const scale = useSharedValue<number>(bubble.hiddenScale);
  const y = useSharedValue(thumbY);
  useEffect(
    function followThumbPosition() {
      y.value = thumbY;
    },
    [thumbY, y],
  );
  useEffect(
    function animateScrubVisibilityAndDrag() {
      const timing = (ms: number) => ({
        duration: reduced ? GD_MS.reduced : ms,
        easing: reduced ? Easing.linear : Easing.bezier(...GD_BEZIER.ease),
      });
      const on = dragging ? 1 : 0;
      strip.value = withTiming(shown ? 1 : 0, timing(show.fadeMs));
      colour.value = withTiming(on, timing(thumb.ms));
      pop.value = withTiming(on, timing(bubble.fadeMs));
      width.value = reduced ? on : withTiming(on, timing(thumb.ms));
      const to = dragging ? 1 : bubble.hiddenScale;
      scale.value = reduced ? to : withSpring(to, GD_SPRINGS.control);
    },
    [
      shown,
      dragging,
      reduced,
      show.fadeMs,
      thumb.ms,
      bubble.fadeMs,
      bubble.hiddenScale,
      strip,
      colour,
      pop,
      width,
      scale,
    ],
  );
  return {
    stripStyle: useAnimatedStyle(() => ({ opacity: strip.value })),
    thumbStyle: useAnimatedStyle(() => ({
      width: thumb.width + (thumb.dragWidth - thumb.width) * width.value,
      opacity: thumb.opacity + (1 - thumb.opacity) * colour.value,
      backgroundColor: interpolateColor(colour.value, [0, 1], [colors.rest, colors.drag]),
      transform: [{ translateY: y.value }],
    })),
    bubbleStyle: useAnimatedStyle(() => ({
      opacity: pop.value,
      transform: [{ translateY: y.value }, { scale: scale.value }],
    })),
  };
};
