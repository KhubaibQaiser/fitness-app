import { useEffect, useRef, useState } from 'react';
import {
  Easing,
  LinearTransition,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
  type EntryExitAnimationFunction,
} from 'react-native-reanimated';
import { GD_BEZIER, GD_MS, GD_SPRINGS } from '@gymos/ui';
import type { ToolsCalc } from './use-tools-screen';

/** The deck's blocks rise this far, 40 ms apart; a new calculator's wells 28 ms apart (shared 10.14). */
const RISE_PX = 12;
const DECK_STAGGER_MS = 40;
const WELL_STAGGER_MS = 28;
const HERO_FROM_PX = 6;
/** The app picks the reduced motion itself (10.6), so Reanimated must not cut it again for the system setting. */
const OWN = ReduceMotion.Never;
const LAYOUT = { ...GD_SPRINGS.layout, reduceMotion: OWN };
const OUT = Easing.bezier(...GD_BEZIER.scriptOut);

/** A pane takes its new height on the layout spring (Tools 7.3, 7.4). */
const RESIZE = LinearTransition.springify()
  .stiffness(GD_SPRINGS.layout.stiffness)
  .damping(GD_SPRINGS.layout.damping)
  .mass(GD_SPRINGS.layout.mass)
  .reduceMotion(OWN);

/** A new calculator's well rises 12 px on the layout spring, `i` places in (7.3). */
const wellRise =
  (i: number): EntryExitAnimationFunction =>
  () => {
    'worklet';
    return {
      initialValues: { opacity: 0, transform: [{ translateY: RISE_PX }] },
      animations: {
        opacity: withDelay(i * WELL_STAGGER_MS, withSpring(1, LAYOUT), OWN),
        transform: [{ translateY: withDelay(i * WELL_STAGGER_MS, withSpring(0, LAYOUT), OWN) }],
      },
    };
  };

/** The hero fades in from `from` px below over 240 ms on the script's out curve (7.3). */
const fadeUp =
  (from: number): EntryExitAnimationFunction =>
  () => {
    'worklet';
    const t = { duration: GD_MS.move, easing: OUT, reduceMotion: OWN };
    return {
      initialValues: { opacity: 0, transform: [{ translateY: from }] },
      animations: { opacity: withTiming(1, t), transform: [{ translateY: withTiming(0, t) }] },
    };
  };

/**
 * Native: Tools' motion (design.md 7, shared 10.14). The entrance, each time the screen arrives (first load,
 * and from another dock item) once the numbers are in: the plate, the results pane and the inputs pane rise
 * 12 px from nothing on the layout spring, 40 ms apart. A calculator change: both panes take their new heights
 * on the layout spring, the new wells rise 28 ms apart, the hero fades in from 6 px and the working fades in,
 * over 240 ms. Reduced motion: the entrance is a 120 ms fade, a change cuts (7.8).
 */
export const useToolsNativeMotion = ({
  ready,
  arrival,
  focused,
  calc,
  reduced,
}: {
  ready: boolean;
  /** Goes up each time the screen arrives (the route's focus). */
  arrival: number;
  /** Whether the screen is in front; while it is not, the blocks wait at nothing, so an arrival never flashes. */
  focused: boolean;
  calc: ToolsCalc;
  reduced: boolean;
}) => {
  // Loading draws the real layout (state 1), so the blocks show; with the numbers already in, they start at nothing.
  const plate = useSharedValue(ready ? 0 : 1);
  const results = useSharedValue(ready ? 0 : 1);
  const inputs = useSharedValue(ready ? 0 : 1);
  const risen = useRef<number | null>(null);
  useEffect(() => {
    if (focused || !ready) return;
    [plate, results, inputs].forEach((v) => {
      v.value = 0;
    });
  }, [focused, ready, plate, results, inputs]);
  useEffect(() => {
    if (!ready || risen.current === arrival) return;
    risen.current = arrival;
    [plate, results, inputs].forEach((v, i) => {
      v.value = 0;
      v.value = reduced
        ? withTiming(1, { duration: GD_MS.reduced, easing: Easing.linear, reduceMotion: OWN })
        : withDelay(i * DECK_STAGGER_MS, withSpring(1, LAYOUT), OWN);
    });
  }, [ready, arrival, reduced, plate, results, inputs]);
  const plateStyle = useAnimatedStyle(() => ({
    opacity: plate.value,
    transform: [{ translateY: reduced ? 0 : (1 - plate.value) * RISE_PX }],
  }));
  const resultsStyle = useAnimatedStyle(() => ({
    opacity: results.value,
    transform: [{ translateY: reduced ? 0 : (1 - results.value) * RISE_PX }],
  }));
  const inputsStyle = useAnimatedStyle(() => ({
    opacity: inputs.value,
    transform: [{ translateY: reduced ? 0 : (1 - inputs.value) * RISE_PX }],
  }));
  // A change plays only after the calculator changes once: the first draw is the entrance's. It is worked out
  // while rendering, so the render that mounts the new calculator's blocks already carries their `entering`
  // (https://react.dev/learn/you-might-not-need-an-effect#adjusting-some-state-when-a-prop-changes).
  const [first] = useState(calc);
  const [changed, setChanged] = useState(false);
  if (!changed && calc !== first) setChanged(true);
  const moves = changed && !reduced;
  return {
    plateStyle,
    resultsStyle,
    inputsStyle,
    resize: reduced ? undefined : RESIZE,
    wellEntering: (i: number) => (moves ? wellRise(i) : undefined),
    heroEntering: moves ? fadeUp(HERO_FROM_PX) : undefined,
    workingEntering: moves ? fadeUp(0) : undefined,
  };
};
