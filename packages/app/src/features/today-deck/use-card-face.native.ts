import { useEffect, useRef, type ComponentRef, type RefObject } from 'react';
import type { View } from 'react-native';
import {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { GD_BEZIER, GD_MS } from '@gymos/ui';
import { DRAG, flingTarget, flingTiming } from './today-deck-drag';
import { flyOffset } from './today-native-frames';
import type { DragShared, Face } from './use-card-gesture.native';

/** How a card leaves the stack: a fade, the skip throw, or (after the done moment) its flight is over. */
export type Leave =
  { kind: 'gone' } | { kind: 'fling'; speed: number; slope: number } | { kind: 'fly' };

export type CardFaceEnv = {
  id: string;
  leave: Leave | null;
  /** The done moment's flight into the week ring is on (5.7, from 260 ms). */
  flying: boolean;
  ring: RefObject<ComponentRef<typeof View> | null>;
  windowHeight: number;
  reduced: boolean;
  drag: DragShared;
  /** The throw has finished: the stack drops the card. */
  onLeft: (id: string) => void;
};

const CARD = { duration: GD_MS.card, easing: Easing.bezier(...GD_BEZIER.card) };

/**
 * Native: the face the drag moves (design.md 5.5, 5.7). Owns the face's place, tilt, growth and opacity,
 * the two drag stamps, the snap back on the card curve, the skip throw (to 60% of the window above,
 * carrying its drift, 4° clockwise, fading on `ease-in`) and the done flight into the ring (360 ms).
 */
export const useCardFace = (env: CardFaceEnv) => {
  const face: Face = {
    x: useSharedValue(0),
    y: useSharedValue(0),
    r: useSharedValue(0),
    s: useSharedValue(1),
    act: useSharedValue(0),
    skip: useSharedValue(0),
  };
  const opacity = useSharedValue(1);
  const box = useRef<ComponentRef<typeof View>>(null);
  const { drag } = env;

  /** Not committed (or acted): back on the card curve; the stamps cut to 0, the light returns. */
  const snapBack = () => {
    face.x.value = withTiming(0, CARD);
    face.y.value = withTiming(0, CARD);
    face.r.value = withTiming(0, CARD);
    face.s.value = withTiming(1, CARD);
    face.act.value = 0;
    face.skip.value = 0;
    drag.lightX.value = withTiming(0, CARD);
    drag.lightY.value = withTiming(0, CARD);
    drag.act.value = 0;
    drag.skip.value = 0;
  };

  const left = () => env.onLeft(env.id);
  const leaveKind = env.leave?.kind ?? null;
  useEffect(() => {
    const leave = env.leave;
    if (leave?.kind !== 'fling') return undefined;
    face.act.value = 0;
    face.skip.value = 0;
    drag.lightX.value = withTiming(0, CARD);
    drag.lightY.value = withTiming(0, CARD);
    drag.act.value = 0;
    drag.skip.value = 0;
    const from = { x: face.x.value, y: face.y.value };
    const to = flingTarget(from, env.windowHeight, leave.speed, leave.slope);
    const t = flingTiming(Math.hypot(to.x - from.x, to.y - from.y), leave.speed);
    const done = (fin?: boolean) => {
      'worklet';
      if (fin === true) scheduleOnRN(left);
    };
    if (env.reduced) {
      opacity.value = withTiming(0, { duration: GD_MS.reduced, easing: Easing.linear }, done);
      return undefined;
    }
    const move = {
      duration: t.ms,
      easing: t.curve === null ? Easing.linear : Easing.bezier(...t.curve),
    };
    face.x.value = withTiming(to.x, move);
    face.y.value = withTiming(to.y, move);
    face.r.value = withTiming(to.r, move);
    // `ease-in` over the same time; the card is dropped 30 ms after (5.5).
    opacity.value = withTiming(0, { duration: t.ms, easing: Easing.bezier(0.42, 0, 1, 1) });
    const timer = setTimeout(left, t.ms + DRAG.removeAfterMs);
    return () => clearTimeout(timer);
    // Runs once, when the card starts to leave by the throw.
  }, [leaveKind]);

  useEffect(() => {
    if (!env.flying) return;
    const ring = env.ring.current;
    const card = box.current;
    if (ring === null || card === null) return;
    card.measureInWindow((cx, cy, cw, ch) => {
      ring.measureInWindow((rx, ry, rw, rh) => {
        const o = flyOffset(
          { x: cx, y: cy, width: cw, height: ch },
          { x: rx, y: ry, width: rw, height: rh },
        );
        cancelAnimation(face.x);
        cancelAnimation(face.y);
        const move = { duration: 360, easing: Easing.bezier(0.55, -0.15, 0.75, 0.3) };
        face.x.value = withTiming(o.x, move);
        face.y.value = withTiming(o.y, move);
        face.r.value = withTiming(14, move);
        face.s.value = withTiming(0.1, move);
        opacity.value = withTiming(0, { duration: 360, easing: Easing.bezier(0.7, 0, 1, 1) });
      });
    });
    // Once, when the flight starts.
  }, [env.flying]);

  return {
    face,
    box,
    snapBack,
    // Turned about the point 50% across and 80% down: the drag's tilt and the flight's landing point.
    faceStyle: useAnimatedStyle(() => ({
      opacity: opacity.value,
      transform: [
        { translateX: face.x.value },
        { translateY: face.y.value },
        { rotate: `${face.r.value}deg` },
        { scale: face.s.value },
      ],
    })),
    actStyle: useAnimatedStyle(() => ({ opacity: face.act.value })),
    skipStyle: useAnimatedStyle(() => ({ opacity: face.skip.value })),
  };
};
