import { useEffect, useState } from 'react';
import type { AccessibilityActionEvent, LayoutChangeEvent, ViewStyle } from 'react-native';
import { useCompetingGestures, usePanGesture, useTapGesture } from 'react-native-gesture-handler';
import {
  Easing,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { GD_BEZIER, GD_MS, GD_SPRINGS, useGdColors, useReducedMotion } from '@gymos/ui';
import { useGdWellShadow } from '../use-gd-well-shadow.native';
import type { GdSliderProps } from './gd-slider';
import { gdSliderSpot } from './gd-slider-maths';
import { GD_SLIDER_KNOB, gdSliderFill, gdSliderStep, gdSliderValueAt } from './gd-slider-touch';

/** Past this many points sideways a touch drags the knob; past it up or down it scrolls the page (`pan-y`). */
const DRAG_SLOP = 8;
const HELD_SCALE = 1.14;
/** The app picks the reduced motion itself (10.6), so Reanimated must not cut it again for the system setting. */
const OWN = ReduceMotion.Never;
const CONTROL = { ...GD_SPRINGS.control, reduceMotion: OWN };
/** CSS `ease` (10.2): web's opacity transition names no curve. */
const EASE = Easing.bezier(...GD_BEZIER.ease);

/**
 * Native: the labelled slider's touch, motion and look (shared 9.35). A Gesture Handler `Pan` drags the knob once a
 * touch moves 8 sideways (a vertical move fails it, so the page scrolls); a tap jumps to the touch. While a finger
 * is down the knob grows to 1.14 on the control spring and the knob and fill follow it at once; a change from
 * elsewhere (a goal or pace choice, a VoiceOver step) glides them on the control spring. Reduced motion: no glide,
 * no grow (10.6). Waiting: opacity .4 over 240 ms (120 under reduced motion), no touch.
 */
export const useGdSliderTouch = ({
  min,
  max,
  value,
  fillFrom,
  keySteps,
  waiting = false,
  onChange,
}: Pick<
  GdSliderProps,
  'min' | 'max' | 'value' | 'fillFrom' | 'keySteps' | 'waiting' | 'onChange'
>) => {
  const c = useGdColors();
  const reduced = useReducedMotion();
  const railShadow = useGdWellShadow({ edge: c.rule });
  const [width, setWidth] = useState(0);
  const [held, setHeld] = useState(false);
  const fill = gdSliderFill(value, fillFrom, min, max);
  const spot = useSharedValue(gdSliderSpot(value, min, max));
  const fillStart = useSharedValue(fill.start);
  const fillSize = useSharedValue(fill.size);
  const scale = useSharedValue(1);
  const dim = useSharedValue(waiting ? 0.4 : 1);
  const to = gdSliderSpot(value, min, max);
  useEffect(() => {
    const cut = held || reduced;
    spot.value = cut ? to : withSpring(to, CONTROL);
    fillStart.value = cut ? fill.start : withSpring(fill.start, CONTROL);
    fillSize.value = cut ? fill.size : withSpring(fill.size, CONTROL);
  }, [to, fill.start, fill.size, held, reduced, spot, fillStart, fillSize]);
  useEffect(() => {
    scale.value = reduced ? 1 : withSpring(held ? HELD_SCALE : 1, CONTROL);
  }, [held, reduced, scale]);
  useEffect(() => {
    dim.value = withTiming(waiting ? 0.4 : 1, {
      duration: reduced ? GD_MS.reduced : GD_MS.move,
      easing: reduced ? Easing.linear : EASE,
      reduceMotion: OWN,
    });
  }, [waiting, reduced, dim]);
  const run = Math.max(0, width - GD_SLIDER_KNOB);
  const knobStyle = useAnimatedStyle(() => ({
    start: spot.value * run,
    transform: [{ scale: scale.value }],
  }));
  const fillStyle = useAnimatedStyle(() => ({
    start: fillStart.value * run,
    width: fillSize.value * run,
  }));
  const boxStyle = useAnimatedStyle(() => ({ opacity: dim.value }));
  const set = (x: number) => onChange(gdSliderValueAt(x, width, min, max));
  const enabled = !waiting && width > 0;
  const pan = usePanGesture({
    enabled,
    runOnJS: true,
    activeOffsetX: [-DRAG_SLOP, DRAG_SLOP],
    failOffsetY: [-DRAG_SLOP, DRAG_SLOP],
    onBegin: () => setHeld(true),
    onActivate: (e) => set(e.x),
    onUpdate: (e) => set(e.x),
    onFinalize: () => setHeld(false),
  });
  const tap = useTapGesture({ enabled, runOnJS: true, onActivate: (e) => set(e.x) });
  const by = keySteps?.arrow ?? 1;
  const rail: ViewStyle = {
    position: 'absolute',
    start: GD_SLIDER_KNOB / 2,
    end: GD_SLIDER_KNOB / 2,
    top: 19,
    height: 6,
    borderRadius: 3,
    backgroundColor: c.well,
    boxShadow: railShadow,
  };
  return {
    c,
    rail,
    knobStyle,
    fillStyle,
    boxStyle,
    gesture: useCompetingGestures(pan, tap),
    spot: (n: number) => gdSliderSpot(n, min, max) * run,
    onLayout: (e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width),
    onAccessibilityAction: (e: AccessibilityActionEvent) => {
      if (waiting) return;
      if (e.nativeEvent.actionName === 'increment') onChange(gdSliderStep(value, min, max, by));
      if (e.nativeEvent.actionName === 'decrement') onChange(gdSliderStep(value, min, max, -by));
    },
  };
};
