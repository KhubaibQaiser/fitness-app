import { useEffect, useRef } from 'react';
import type { LayoutChangeEvent, TextStyle, ViewStyle } from 'react-native';
import {
  Easing,
  interpolate,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import type { GoalPreset } from '@gymos/core/nutrition';
import type { WeightUnit } from '@gymos/core/units';
import { GD_BEZIER, GD_MS, GD_SPRINGS, useGdColors, useReducedMotion } from '@gymos/ui';
import { paceValueText } from '../../features/goal-form/pace-value-text';
import type { PaceControlView } from '../../lib/pace-control';
import { gdText } from '../gd-text';
import { gdGoalEnds, gdGoalHelper } from './gd-goal-copy';

/** The icon's one pop: up to 1.16 at 35% of 420 ms, then back (shared 9.42, web's keyframes). */
const POP = { scale: 1.16, at: 0.35 } as const;
/** The app picks the reduced motion itself (10.6), so Reanimated must not cut it again for the system setting. */
const OWN = ReduceMotion.Never;
/** CSS `ease` (10.2): web's `.ch` opacity transition names no curve. */
const EASE = Easing.bezier(...GD_BEZIER.ease);

/**
 * Native: what the Goal part draws and how (shared 9.42), from the shipped `buildPaceControlView` through the same
 * copy as web's `use-gd-goal.ts`: the pressed pace, the value line, the ends, the helper or its warning. The pace
 * choice and the ends wait at .4 (240 ms on `ease`, 120 linear under reduced motion); the warning line arrives once, its height from 0 with its opacity on
 * the layout spring and the icon's pop; reduced motion: it shows at once (10.6).
 */
export const useGdGoalLook = ({
  pace,
  preset,
  weightUnit,
  emptyHint,
}: {
  pace: PaceControlView | null;
  preset: GoalPreset;
  weightUnit: WeightUnit;
  emptyHint: string;
}) => {
  const c = useGdColors();
  const reduced = useReducedMotion();
  const helper = gdGoalHelper(pace, preset, emptyHint);
  const waiting = pace === null;
  const paceWaits = pace === null || preset === 'MAINTAIN';
  const measured = useSharedValue(0);
  const open = useSharedValue(1);
  const pop = useSharedValue(1);
  const paceDim = useSharedValue(paceWaits ? 0.4 : 1);
  const endsDim = useSharedValue(waiting ? 0.4 : 1);
  const was = useRef(helper.tone);
  useEffect(() => {
    const before = was.current;
    was.current = helper.tone;
    if (helper.tone === null || before !== null || reduced) return;
    open.value = 0;
    open.value = withSpring(1, { ...GD_SPRINGS.layout, reduceMotion: OWN });
    // One progress over 420 ms on the control curve, mapped through the keyframes (shared 10.10, the second kind):
    // web's one Web Animation with `gdSpringEasing('control')`; `controlFallback` is 10.1's stand-in for it.
    pop.value = 0;
    pop.value = withTiming(1, {
      duration: GD_MS.release,
      easing: Easing.bezier(...GD_BEZIER.controlFallback),
      reduceMotion: OWN,
    });
  }, [helper.tone, reduced, open, pop]);
  useEffect(() => {
    const fade = {
      duration: reduced ? GD_MS.reduced : GD_MS.move,
      easing: reduced ? Easing.linear : EASE,
      reduceMotion: OWN,
    };
    paceDim.value = withTiming(paceWaits ? 0.4 : 1, fade);
    endsDim.value = withTiming(waiting ? 0.4 : 1, fade);
  }, [paceWaits, waiting, reduced, paceDim, endsDim]);
  const line = useAnimatedStyle(() => ({
    height: measured.value * open.value,
    opacity: open.value,
  }));
  const icon = useAnimatedStyle(() => ({
    transform: [{ scale: interpolate(pop.value, [0, POP.at, 1], [1, POP.scale, 1]) }],
  }));
  const paceStyle = useAnimatedStyle(() => ({ opacity: paceDim.value }));
  const endsStyle = useAnimatedStyle(() => ({ opacity: endsDim.value }));
  const small: TextStyle = { ...gdText('fieldHelper', 'phone'), color: c.ink2 };
  const ends: ViewStyle = {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  };
  return {
    helper,
    waiting,
    paceWaits,
    // A custom target presses no pace (its thumb fades); Maintain's pace choice waits.
    pressed: pace === null || pace.kcalOverridden ? null : pace.nearestRate,
    valueLine: pace === null ? null : paceValueText(pace, weightUnit),
    endWords: pace === null ? null : gdGoalEnds(preset, pace.min, pace.max),
    toneColor: helper.tone === null ? c.ink2 : c[helper.tone],
    paceStyle,
    endsStyle,
    line,
    icon,
    onLineLayout: (e: LayoutChangeEvent) => {
      measured.value = e.nativeEvent.layout.height;
    },
    look: {
      sub: { ...gdText('smallLabel', 'phone'), color: c.ink2, marginTop: 14, marginBottom: 6 },
      // 500 14/20 on the phone (9.42 "pv"): the field error's cut and size.
      value: { ...gdText('fieldError', 'phone'), color: c.ink, marginTop: 10 },
      ends,
      small,
      fold: { marginTop: 8, overflow: 'hidden' } satisfies ViewStyle,
      // Measured at its own height in a box whose height follows it (the accordion's fold, 9.40).
      lineInner: { position: 'absolute', top: 0, start: 0, end: 0 } satisfies ViewStyle,
      helper: small,
      warning: { ...gdText('fieldError', 'phone'), flex: 1 } satisfies TextStyle,
      warnRow: { flexDirection: 'row', gap: 6 } satisfies ViewStyle,
      warnIcon: { marginTop: 2 } satisfies ViewStyle,
    },
  };
};
