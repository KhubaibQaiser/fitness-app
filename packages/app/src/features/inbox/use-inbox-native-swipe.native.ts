import { usePanGesture } from 'react-native-gesture-handler';
import {
  Easing,
  ReduceMotion,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { GD_BEZIER, GD_MS } from '@gymos/ui';
import { inboxSwipePull, inboxSwipeSeat } from './inbox-motion';

/** A far-off right edge: only a pull to the left starts the swipe (the range's own end is not wanted). */
const NO_RIGHT = 10_000;

/**
 * Native: swipe left to mark one notice read (shared 9.28, design.md 5.7, 7.7) as a Gesture Handler `Pan`
 * (https://docs.swmansion.com/react-native-gesture-handler/docs/gestures/pan-gesture): it starts after 8 px to the
 * left and fails on 8 px up or down, so the list still scrolls
 * (`activeOffsetX`, `failOffsetY`). The row follows the finger on the UI thread (1 to 1 to 96 px, then a third
 * as fast); armed at 72; on release it returns over 440 ms on the card curve and, armed, the notice is marked.
 * Reduced motion: the return is a cut. `onStart` cancels the row's press and blocks the tap that follows.
 * `pull` is the pulled distance in px (positive), `pop` the armed pop's progress 0 to 1.
 */
export const useInboxNativeSwipe = ({
  enabled,
  reduced,
  onMark,
  onStart,
}: {
  enabled: boolean;
  reduced: boolean;
  onMark: () => void;
  onStart: () => void;
}): {
  pan: ReturnType<typeof usePanGesture>;
  pull: SharedValue<number>;
  pop: SharedValue<number>;
} => {
  const pull = useSharedValue(0);
  const pop = useSharedValue(0);
  const pan = usePanGesture({
    enabled,
    activeOffsetX: [-8, NO_RIGHT],
    failOffsetY: [-8, 8],
    onActivate: () => {
      scheduleOnRN(onStart);
    },
    onUpdate: (e) => {
      const was = inboxSwipeSeat(pull.value).armed;
      pull.value = inboxSwipePull(e.translationX);
      // The seat pops as it arms: one progress value on the control fallback curve (shared 10.10).
      if (!was && inboxSwipeSeat(pull.value).armed && !reduced) {
        pop.value = 0;
        pop.value = withTiming(1, {
          duration: GD_MS.release,
          easing: Easing.bezier(...GD_BEZIER.controlFallback),
          reduceMotion: ReduceMotion.Never,
        });
      }
    },
    onDeactivate: (e) => {
      const armed = inboxSwipeSeat(pull.value).armed;
      pull.value = reduced
        ? 0
        : withTiming(0, {
            duration: GD_MS.card,
            easing: Easing.bezier(...GD_BEZIER.card),
            reduceMotion: ReduceMotion.Never,
          });
      if (armed && !e.canceled) scheduleOnRN(onMark);
    },
  });
  return { pan, pull, pop };
};
