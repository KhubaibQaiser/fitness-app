import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { AccessibilityInfo, type View } from 'react-native';
import {
  cancelAnimation,
  Easing,
  useSharedValue,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { GD_MS, GD_SPRINGS } from '@gymos/ui';
import { SAY } from './today-deck-copy';
import type { DeckClient } from './today-deck-data';
import { NUDGE, turnDegrees } from './today-native-frames';

type Host = ComponentRef<typeof View>;

/** What is moving: a turn (spring), its reduced-motion crossfade, or the nudge. */
type Turning = {
  n: number;
  id: string;
  back: boolean;
  dir: 1 | -1;
  kind: 'turn' | 'fade' | 'nudge';
};

/** The top card's turn as its card reads it (5.6). Only the card whose id is `id` moves. */
export type CardTurn = {
  id: string | null;
  /** The top card shows its back at rest. */
  flipped: boolean;
  /** `turn` or `nudge` running: both sides on frozen glass, the 3D transforms live. */
  turning: boolean;
  /** The reduced-motion crossfade running (120 ms, nothing rotates). */
  fading: boolean;
  dir: 1 | -1;
  /** Turn progress on the turn spring, 0 to 1: lift, shadow, light, rims and the stack's dip read it. */
  p: SharedValue<number>;
  /** Side A's rotation during a turn, in degrees (side B is 180 more). */
  deg: SharedValue<number>;
  /** The nudge's progress on its curve, 0 to 1. */
  nudge: SharedValue<number>;
  /** The crossfade's progress, 0 to 1. */
  fade: SharedValue<number>;
  refs: { a: { current: Host | null }; b: { current: Host | null } };
};

/**
 * Native: the top card turns over (design.md 5.6): one turn spring drives the rotation and every keyframe;
 * reduced motion crossfades the sides over 120 ms. Once per entrance, 1 s in, the nudge rocks the card so
 * the turn is found (5.1 step 7). A drag starting mid-turn or mid-nudge lands it at once. When the turn
 * lands, screen-reader focus moves to the other side's turn button and the live line says which side shows.
 */
export const useCardTurn = (
  front: DeckClient | null,
  reduced: boolean,
  busy: boolean,
  say: (text: string) => void,
  entrance: number,
) => {
  const [backOf, setBackOf] = useState<string | null>(null);
  const [turning, setTurning] = useState<Turning | null>(null);
  const [refs] = useState(() => ({
    a: { current: null as Host | null },
    b: { current: null as Host | null },
  }));
  const p = useSharedValue(0);
  const deg = useSharedValue(0);
  const nudge = useSharedValue(0);
  const fade = useSharedValue(0);
  const frontId = front?.id ?? null;
  const flipped = backOf !== null && backOf === frontId;
  const live = useRef(turning);
  live.current = turning;

  const seq = useRef(0);

  // Takes the turn's number: an object handed back from the UI thread is a copy, not the same object.
  // The shared values keep their end values; the next turn sets its own start.
  const finish = (n: number) => {
    const t = live.current;
    if (t?.n !== n) return;
    live.current = null;
    cancelAnimation(p);
    cancelAnimation(deg);
    cancelAnimation(nudge);
    cancelAnimation(fade);
    setTurning(null);
    if (t.kind === 'nudge') return;
    setBackOf(t.back ? t.id : null);
    const target = (t.back ? refs.b : refs.a).current;
    if (target !== null) AccessibilityInfo.sendAccessibilityEvent(target, 'focus');
  };

  // The nudge: once per entrance, 1 s after it starts, unless a turn, the done moment or a turned card is
  // in the way then. `now` holds this render's values for the timer.
  const now = useRef({ busy, flipped, frontId });
  now.current = { busy, flipped, frontId };
  const nudgeFor = useRef(0);
  useEffect(() => {
    if (reduced || entrance === 0 || frontId === null || nudgeFor.current === entrance)
      return undefined;
    nudgeFor.current = entrance;
    const timer = setTimeout(() => {
      const { busy: blocked, flipped: back, frontId: id } = now.current;
      if (live.current !== null || blocked || back || id === null) return;
      seq.current += 1;
      const n = seq.current;
      const t: Turning = { n, id, back: false, dir: 1, kind: 'nudge' };
      live.current = t;
      setTurning(t);
      // A turn landed early by a drag leaves `deg` mid-way; the nudge rocks from face up.
      deg.value = 0;
      p.value = 0;
      nudge.value = 0;
      nudge.value = withTiming(
        1,
        { duration: NUDGE.ms, easing: Easing.bezier(...NUDGE.curve) },
        (done) => {
          'worklet';
          if (done === true) scheduleOnRN(finish, n);
        },
      );
    }, NUDGE.afterMs);
    return () => clearTimeout(timer);
    // Once per entrance: the top card at the deal is nudged, later top cards are not.
  }, [entrance, reduced, frontId === null]);

  const turn = (dir: 1 | -1) => {
    if (front === null || live.current !== null || busy) return;
    seq.current += 1;
    const n = seq.current;
    const t: Turning = { n, id: front.id, back: !flipped, dir, kind: reduced ? 'fade' : 'turn' };
    say(SAY.turned(front.name, t.back));
    live.current = t;
    setTurning(t);
    const done = (fin?: boolean) => {
      'worklet';
      if (fin === true) scheduleOnRN(finish, n);
    };
    if (reduced) {
      fade.value = 0;
      fade.value = withTiming(1, { duration: GD_MS.reduced, easing: Easing.linear }, done);
      return;
    }
    const { from, to } = turnDegrees(flipped, dir);
    deg.value = from;
    p.value = 0;
    deg.value = withSpring(to, GD_SPRINGS.turn);
    p.value = withSpring(1, GD_SPRINGS.turn, done);
  };

  const card: CardTurn = {
    id: turning?.id ?? null,
    flipped,
    turning: turning !== null && turning.kind !== 'fade',
    fading: turning?.kind === 'fade',
    dir: turning?.dir ?? 1,
    p,
    deg,
    nudge,
    fade,
    refs,
  };

  return {
    card,
    turn,
    /** A drag started: a turn or nudge in progress lands at once (5.5). */
    land: () => {
      if (live.current !== null) finish(live.current.n);
    },
  };
};
