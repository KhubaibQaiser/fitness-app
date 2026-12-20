import {
  Easing,
  LinearTransition,
  ReduceMotion,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
  type EntryExitAnimationFunction,
} from 'react-native-reanimated';
import { GD_BEZIER, GD_DOCK_BADGE, GD_MS, GD_SPRINGS } from '@gymos/ui';
import { INBOX_MOTION } from './inbox-motion';

/**
 * The native Inbox's list motion as Reanimated layout animations, the values of the web's `useInboxMotion`
 * (design.md 7.1, 7.3, 7.6; shared 9.28, 10.9). The screen applies reduced motion itself (shared 10.6, 7.10), so
 * every animation sets `ReduceMotion.Never`
 * (https://docs.swmansion.com/react-native-reanimated/docs/guides/accessibility). Custom entering and exiting
 * animations (https://docs.swmansion.com/react-native-reanimated/docs/layout-animations/custom-animations) and
 * a list item layout transition for the rows that stay
 * (https://docs.swmansion.com/react-native-reanimated/docs/layout-animations/layout-transitions).
 */

const never = ReduceMotion.Never;
const spring = { ...GD_SPRINGS.layout, reduceMotion: never };
const timing = (duration: number, bezier: readonly [number, number, number, number]) => ({
  duration,
  easing: Easing.bezier(...bezier),
  reduceMotion: never,
});

/** One of the first 16 items on a first load or a tab's return: in order, 28 ms apart, on the layout spring (7.1). */
export const inboxEnter = (index: number): EntryExitAnimationFunction => {
  const { stepMs, dy, scale } = INBOX_MOTION.enter;
  return () => {
    'worklet';
    const wait = index * stepMs;
    return {
      initialValues: { opacity: 0, transform: [{ translateY: dy }, { scale }] },
      animations: {
        opacity: withDelay(wait, withSpring(1, spring), never),
        transform: [
          { translateY: withDelay(wait, withSpring(0, spring), never) },
          { scale: withDelay(wait, withSpring(1, spring), never) },
        ],
      },
    };
  };
};

/** A row a re-flow brings: 150 ms in, it fades in from .96 over 260 ms on the script's `OUT`; reduced: 120 ms (7.6). */
export const inboxArrive = (reduced: boolean): EntryExitAnimationFunction => {
  const { arriveWaitMs, arriveMs, arriveScale } = INBOX_MOTION.reflow;
  const fade = timing(INBOX_MOTION.reducedMs, [0, 0, 1, 1]);
  const grow = timing(arriveMs, GD_BEZIER.scriptOut);
  return () => {
    'worklet';
    if (reduced)
      return { initialValues: { opacity: 0 }, animations: { opacity: withTiming(1, fade) } };
    return {
      initialValues: { opacity: 0, transform: [{ scale: arriveScale }] },
      animations: {
        opacity: withDelay(arriveWaitMs, withTiming(1, grow), never),
        transform: [{ scale: withDelay(arriveWaitMs, withTiming(1, grow), never) }],
      },
    };
  };
};

/** A row that leaves: it fades over 90 ms `ease-out` at its place while it scales to .96 (shared 9.28). */
export const inboxLeave: EntryExitAnimationFunction = () => {
  'worklet';
  const { leaveMs, arriveScale, slideMs } = INBOX_MOTION.reflow;
  return {
    initialValues: { opacity: 1, transform: [{ scale: 1 }] },
    animations: {
      opacity: withTiming(0, {
        duration: leaveMs,
        easing: Easing.bezier(...GD_BEZIER.easeOut),
        reduceMotion: never,
      }),
      transform: [
        {
          scale: withTiming(arriveScale, {
            duration: slideMs,
            easing: Easing.bezier(...GD_BEZIER.scriptOut),
            reduceMotion: never,
          }),
        },
      ],
    },
  };
};

/** Rows that stay slide to their new place: 70 ms in, over 240 ms on `out` (shared 9.28). */
export const INBOX_ROW_SLIDE = LinearTransition.delay(INBOX_MOTION.reflow.slideWaitMs)
  .duration(INBOX_MOTION.reflow.slideMs)
  .easing(Easing.bezier(...GD_BEZIER.out))
  .reduceMotion(never);

/** The tray's height follows the rows over 240 ms on `out`, 70 ms in (shared 9.28). */
export const inboxTrayHeight = (to: number, reduced: boolean) => {
  'worklet';
  return reduced
    ? to
    : withDelay(
        INBOX_MOTION.reflow.trayWaitMs,
        withTiming(to, timing(INBOX_MOTION.reflow.trayMs, GD_BEZIER.out)),
        never,
      );
};

/** The tray fades with its last rows over 160 ms `ease-out`, and comes back 240 ms (7.5, 7.6). */
export const inboxTrayFade = (to: 0 | 1, reduced: boolean) => {
  'worklet';
  return withTiming(to, {
    duration: reduced ? GD_MS.reduced : to === 0 ? INBOX_MOTION.reflow.trayFadeMs : GD_MS.move,
    easing: to === 0 ? Easing.bezier(...GD_BEZIER.easeOut) : Easing.bezier(...GD_BEZIER.ease),
    reduceMotion: never,
  });
};

/**
 * The seat's armed pop (shared 9.28, 10.10, 10.12): scale 1.16 at 35% over 420 ms on the control curve, per
 * segment, so a `withSequence` of one `withTiming` each, 147 ms up and 273 ms down.
 */
export const inboxArmedPop = () => {
  'worklet';
  const { scale, at, ms } = GD_DOCK_BADGE.pop;
  const easing = Easing.bezier(...GD_BEZIER.controlFallback);
  return withSequence(
    never,
    withTiming(scale, { duration: ms * at, easing, reduceMotion: never }),
    withTiming(1, { duration: ms * (1 - at), easing, reduceMotion: never }),
  );
};
