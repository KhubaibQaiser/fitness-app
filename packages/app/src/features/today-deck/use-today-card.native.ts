import { useMemo, useState } from 'react';
import type { LayoutChangeEvent } from 'react-native';
import { useTapGesture } from 'react-native-gesture-handler';
import { Extrapolation, interpolate, useAnimatedStyle } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { GLASS_DECK_COLORS, GLASS_DECK_SHADOWS, shadowsCss, useGlassDeckMode } from '@gymos/ui';
import type { Release } from './today-deck-drag';
import { shortCard } from './today-deck-layout';
import { glintStops, NUDGE, shadowShift, TURN } from './today-native-frames';
import { useCardFace, type CardFaceEnv } from './use-card-face.native';
import { useCardGesture } from './use-card-gesture.native';
import { useCardPlace } from './use-card-place.native';
import type { CardTurn } from './use-card-turn.native';
import { useTodayFade } from './use-today-fade.native';

export type TodayCardEnv = Omit<CardFaceEnv, 'id'> & {
  id: string;
  depth: number;
  gone: boolean;
  deal: boolean;
  reduced: boolean;
  /** The stack's turn; it moves this card only while `turn.id` is this card's id. */
  turn: CardTurn;
  /** This card is the top card and its turn hook speaks for it. */
  top: boolean;
  /** The done moment or a turn is running: no drag, no tap. */
  busy: boolean;
  canSkip: boolean;
  onStart: () => void;
  onRelease: (r: Release, dir: 1 | -1) => void;
  /** A tap on a card behind the top one brings it up (5.3). */
  onPeek: (id: string) => void;
  /** The done stamp is on: the card's words dim to .25. */
  stamped: boolean;
  /** The turn button's press. */
  onTurn: () => void;
};

export type TodayCardModel = ReturnType<typeof useTodayCard>;

const HALF = [0, 0.5, 1];
const CLAMP = Extrapolation.CLAMP;

/**
 * Native: one card's motion (design.md 3.5 to 3.9, 5.5 to 5.7): its place in the stack, the face the drag
 * moves, the glass per depth, and the turn's sides, lift, shadow, light bands and rims. Web: `use-today-card.ts`
 * with the stack's registry; here each card owns its shared values.
 */
export const useTodayCard = (env: TodayCardEnv) => {
  const mode = useGlassDeckMode();
  const [size, setSize] = useState({ w: 0, h: 0 });
  // One object per height, so the memoised front and back see the same props on a skip.
  const short = useMemo(
    () => shortCard(size.h === 0 ? Number.POSITIVE_INFINITY : size.h),
    [size.h],
  );
  const { turn, reduced } = env;
  const mine = env.top && turn.id === env.id;
  const turning = mine && turn.turning;
  const fading = mine && turn.fading;
  const flipped = env.top && turn.flipped;
  const dir = turn.dir;
  const stops = glintStops(dir);
  // Worked out here, not in the style worklet: a plain function called on the UI thread throws and aborts the app.
  const shift = shadowShift(dir);
  const band = size.w * TURN.glintShare;
  const { p, deg, nudge, fade } = turn;

  const place = useCardPlace({
    depth: env.depth,
    gone: env.gone,
    deal: env.deal,
    height: size.h,
    reduced,
    dip: env.depth > 0 && !env.gone ? p : null,
  });
  const face = useCardFace(env);
  const pan = useCardGesture({
    enabled: env.top && !env.busy && env.leave === null,
    canSkip: env.canSkip,
    width: size.w,
    height: size.h,
    face: face.face,
    drag: env.drag,
    onStart: env.onStart,
    // A skip throws from where the finger left it; anything else snaps back on the card curve (5.5).
    onRelease: (r, d) => {
      if (r.kind !== 'skip') face.snapBack();
      env.onRelease(r, d);
    },
  });
  const peek = () => env.onPeek(env.id);
  const peekTap = useTapGesture({
    enabled: !env.top && !env.busy && env.leave === null && env.depth <= 2,
    onDeactivate: (e) => {
      'worklet';
      if (!e.canceled) scheduleOnRN(peek);
    },
  });

  // A side's turn: its own rotation in perspective (React Native has no `preserve-3d`), shown while it faces
  // the eye. Under reduced motion the sides crossfade; at rest the shown side is cut in.
  const side = (b: boolean) => {
    'worklet';
    if (turning) {
      const nd = interpolate(nudge.value, NUDGE.offsets, NUDGE.deg, CLAMP);
      const r = deg.value + (b ? 180 : 0) + (b ? 0 : nd);
      const cos = Math.cos((r * Math.PI) / 180);
      return {
        opacity: cos > 0 ? 1 : 0,
        transform: [{ perspective: TURN.perspective }, { rotateY: `${r}deg` }],
      };
    }
    if (fading) {
      // `flipped` is the side shown before the turn; the crossfade runs to the other one.
      const toB = !flipped;
      const q = fade.value;
      return { opacity: b === toB ? q : 1 - q, transform: [] };
    }
    return { opacity: b === flipped ? 1 : 0, transform: [] };
  };

  const glint = (b: boolean) => {
    'worklet';
    if (!turning) return { opacity: 0 };
    const peak = b ? 0.6 : 0.4;
    return {
      opacity: interpolate(p.value, [0, peak, 1], [0, 0.5, 0], CLAMP),
      transform: [{ translateX: (interpolate(p.value, HALF, stops, CLAMP) / 100) * band }],
    };
  };

  return {
    c: GLASS_DECK_COLORS[mode],
    mode,
    shadowNear: shadowsCss(GLASS_DECK_SHADOWS[mode].shadowNear),
    shadow: shadowsCss(GLASS_DECK_SHADOWS[mode].shadow),
    short,
    onLayout: (e: LayoutChangeEvent) =>
      setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height }),
    size,
    turning,
    flipped,
    face,
    place,
    gesture: env.top ? pan : peekTap,
    // The face grows 5% at the half of a turn on top of the drag's own transform.
    lift: useAnimatedStyle(() => ({
      transform: [{ scale: turning ? interpolate(p.value, HALF, [1, TURN.lift, 1], CLAMP) : 1 }],
    })),
    glass: {
      near: useTodayFade(env.depth === 0 && !env.gone && !turning ? 1 : 0, reduced),
      far: useTodayFade(env.depth === 1 ? 1 : 0, reduced),
      farther: useTodayFade(env.depth >= 2 ? 1 : 0, reduced),
    },
    dim: useTodayFade(env.stamped ? 0.25 : 1, reduced),
    // The card above the rest while it leaves by the throw or the flight; otherwise by depth.
    z: env.leave !== null && env.leave.kind !== 'gone' ? 30 : env.flying ? 30 : 10 - env.depth,
    sideA: useAnimatedStyle(() => side(false)),
    sideB: useAnimatedStyle(() => side(true)),
    glintA: useAnimatedStyle(() => glint(false)),
    glintB: useAnimatedStyle(() => glint(true)),
    // The resting shadow narrows, drops and slides to the leaving side; the lift shadow swells at the half.
    shadowBox: useAnimatedStyle(() => ({
      opacity: turning ? 1 : 0,
      transform: [
        { translateX: interpolate(p.value, HALF, [0, shift, 0], CLAMP) },
        { translateY: interpolate(p.value, HALF, [0, TURN.shadowDrop, 0], CLAMP) },
        { scaleX: interpolate(p.value, HALF, [1, TURN.shadowScaleX, 1], CLAMP) },
      ],
    })),
    liftShadow: useAnimatedStyle(() => ({
      opacity: turning ? interpolate(p.value, HALF, [0, 1, 0], CLAMP) : 0,
    })),
    // The rims: a 1 px `edgeHi` edge, brightest edge-on (the designers' fallback for the 4 px side strips).
    rim: useAnimatedStyle(() => ({
      opacity: turning ? interpolate(p.value, HALF, [0, 1, 0], CLAMP) : 0,
    })),
  };
};
