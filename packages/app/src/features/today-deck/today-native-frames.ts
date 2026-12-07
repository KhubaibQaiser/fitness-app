import { STACK } from './today-deck-layout';

/**
 * Today's native motion as numbers (design.md 5.1, 5.6 to 5.8; today.html `flip()`, `nudge()`): what the
 * native twins animate with Reanimated. The web files write the same values as CSS and Web Animations.
 */

export type Box = { x: number; y: number; width: number; height: number };

/** A card at depth `d`: 36 px up per step and 5.5% smaller, from the top centre (3.5). */
export const depthPlace = (d: number) => ({ y: -STACK.peek * d, scale: 1 - STACK.shrink * d });

/** The deal starts a card 46% of its own height down at 94% (5.1). */
export const dealStart = (cardHeight: number) => ({
  y: cardHeight * STACK.dealY,
  scale: STACK.dealScale,
});

export const TURN = {
  perspective: 1100,
  /** Lift at the half (edge-on). */
  lift: 1.05,
  /** The resting shadow narrows, drops and shifts to the leaving side at the half. */
  shadowScaleX: 0.14,
  shadowDrop: 14,
  shadowShift: 10,
  /** The light band is 60% of the card wide. */
  glintShare: 0.6,
  /** The stack behind dips 5 px and to 98.5% at the half. */
  dipY: 5,
  dipScale: 0.985,
} as const;

/** The nudge (5.1 step 7): one curve over the whole rock, the keyframes straight between (shared 10.10). */
export const NUDGE = {
  afterMs: 1000,
  ms: 760,
  offsets: [0, 0.4, 0.8, 1],
  deg: [0, -15, 3, 0],
  curve: [0.45, 0, 0.25, 1],
} as const;

/**
 * The face's rotation for a turn (5.6): from 0 (or 180 showing the back) to `from + dir × 180`. `dir` +1
 * sends the right edge away (a tap on the right half), −1 the left.
 */
export const turnDegrees = (showingBack: boolean, dir: 1 | -1) => {
  const from = showingBack ? 180 : 0;
  return { from, to: from + dir * 180 };
};

/**
 * The band of light, as `translateX` in % of its own width at progress 0, .5 and 1: it crosses the leaving
 * side (−120 to 60, fading in) by the half and carries on across the arriving side (60 to 240, gone by .9).
 * Mirrored for `dir` −1.
 */
export const glintStops = (dir: 1 | -1): readonly [number, number, number] =>
  dir > 0 ? [-120, 60, 240] : [240, 60, -120];

/** The resting shadow shifts away from the side that leaves (today.html: `translate(-dir × 10px, 14px)`). */
export const shadowShift = (dir: 1 | -1) => -dir * TURN.shadowShift;

/**
 * The ring's flight (5.8), first-last-invert-play about the box centre (native transforms turn about the
 * centre): the translate and scale that put the ring, laid out in `now`, back over `from`.
 */
export const flightFrom = (from: Box, now: Box) => ({
  dx: from.x + from.width / 2 - (now.x + now.width / 2),
  dy: from.y + from.height / 2 - (now.y + now.height / 2),
  scale: now.width === 0 ? 1 : from.width / now.width,
});

/** The done card's flight (5.7): the card's point at 50% across and 80% down lands on the ring's centre. */
export const flyOffset = (card: Box, ring: Box) => ({
  x: ring.x + ring.width / 2 - (card.x + card.width / 2),
  y: ring.y + ring.height / 2 - (card.y + card.height * 0.8),
});
