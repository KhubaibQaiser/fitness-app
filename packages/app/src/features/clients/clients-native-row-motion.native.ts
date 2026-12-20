import {
  Easing,
  FadeIn,
  Keyframe,
  LinearTransition,
  withDelay,
  withSpring,
  withTiming,
  type EntryExitAnimationFunction,
} from 'react-native-reanimated';
import { GD_BEZIER, GD_MS, GD_SPRINGS } from '@gymos/ui';
import {
  CLIENTS_EASE,
  CLIENTS_MOTION,
  clientsEndDelay,
  clientsEnterDy,
  clientsScaleDy,
} from './clients-motion';

/**
 * The native roster's motion as Reanimated layout animations, the values of the web's `useClientsRowMotion`
 * (design.md 7.1, 7.4, shared 10.9): custom entering and exiting animations
 * (https://docs.swmansion.com/react-native-reanimated/docs/layout-animations/custom-animations), a list item
 * transition for the rows that stay (https://docs.swmansion.com/react-native-reanimated/docs/layout-animations/list-layout-animations)
 * and a keyframe for the end line (https://docs.swmansion.com/react-native-reanimated/docs/layout-animations/keyframe-animations).
 */

/** The first answer: row `index` enters from 8 px down at .96 and opacity 0, 28 ms after the one above, on the layout spring. */
export const clientsRowEnter = (index: number, rowHeight: number): EntryExitAnimationFunction => {
  const delay = index * CLIENTS_MOTION.enter.stepMs;
  const dy = clientsEnterDy(index, rowHeight);
  const { scale } = CLIENTS_MOTION.enter;
  const spring = GD_SPRINGS.layout;
  return () => {
    'worklet';
    return {
      initialValues: { opacity: 0, transform: [{ translateY: dy }, { scale }] },
      animations: {
        opacity: withDelay(delay, withSpring(1, spring)),
        transform: [
          { translateY: withDelay(delay, withSpring(0, spring)) },
          { scale: withDelay(delay, withSpring(1, spring)) },
        ],
      },
    };
  };
};

/** A row a new answer brings: 70 ms in, it fades in over 260 ms from .96; reduced motion fades over 120 ms. */
export const clientsRowArrive = (
  index: number,
  rowHeight: number,
  reduced: boolean,
): EntryExitAnimationFunction => {
  const { reflow } = CLIENTS_MOTION;
  const dy = clientsScaleDy(index, rowHeight);
  const ease = GD_BEZIER[CLIENTS_EASE.arrive];
  const fade = CLIENTS_MOTION.reduced.fadeMs;
  return () => {
    'worklet';
    if (reduced)
      return {
        initialValues: { opacity: 0 },
        animations: { opacity: withTiming(1, { duration: fade, easing: Easing.linear }) },
      };
    const timing = { duration: reflow.arriveMs, easing: Easing.bezier(...ease) };
    return {
      initialValues: { opacity: 0, transform: [{ translateY: dy }, { scale: reflow.arriveScale }] },
      animations: {
        opacity: withDelay(reflow.waitMs, withTiming(1, timing)),
        transform: [
          { translateY: withDelay(reflow.waitMs, withTiming(0, timing)) },
          { scale: withDelay(reflow.waitMs, withTiming(1, timing)) },
        ],
      },
    };
  };
};

/** A row that leaves: it fades over 90 ms `ease-out` while it scales to .96 over 140 ms on `out`, at its place. */
export const clientsRowLeave = (index: number, rowHeight: number): EntryExitAnimationFunction => {
  const { leave } = CLIENTS_MOTION.reflow;
  const dy = clientsScaleDy(index, rowHeight);
  const fadeEase = GD_BEZIER.easeOut;
  const scaleEase = GD_BEZIER[CLIENTS_EASE.leaveScale];
  return () => {
    'worklet';
    const scaling = { duration: leave.scaleMs, easing: Easing.bezier(...scaleEase) };
    return {
      initialValues: { opacity: 1, transform: [{ translateY: 0 }, { scale: 1 }] },
      animations: {
        opacity: withTiming(0, { duration: leave.fadeMs, easing: Easing.bezier(...fadeEase) }),
        transform: [
          { translateY: withTiming(dy, scaling) },
          { scale: withTiming(leave.scale, scaling) },
        ],
      },
    };
  };
};

/** Rows that stay slide to their new place: 70 ms in, over 240 ms on `out`, from where they are. */
export const CLIENTS_ROW_SLIDE = LinearTransition.delay(CLIENTS_MOTION.reflow.waitMs)
  .duration(CLIENTS_MOTION.reflow.slideMs)
  .easing(Easing.bezier(...GD_BEZIER[CLIENTS_EASE.slide]));

/**
 * "End of the list": after the first answer's rows (240 ms on the script's `OUT`); after a new answer, hidden for
 * the first 60% of 420 ms, then in, linear; under reduced motion the same over 120 ms and no first entrance.
 */
export const clientsEndEnter = (first: boolean, rows: number, reduced: boolean) => {
  if (first && !reduced)
    return FadeIn.duration(CLIENTS_MOTION.end.fadeMs)
      .delay(clientsEndDelay(rows))
      .easing(Easing.bezier(...GD_BEZIER[CLIENTS_EASE.end]));
  if (first) return undefined;
  const hidden = CLIENTS_MOTION.reflow.endHidden * 100;
  return new Keyframe({
    0: { opacity: 0 },
    [hidden]: { opacity: 0 },
    100: { opacity: 1, easing: Easing.linear },
  }).duration(reduced ? GD_MS.reduced : CLIENTS_MOTION.reflow.endMs);
};
