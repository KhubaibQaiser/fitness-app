import type { GdKeyframe } from './gd-anim';
import { cssBezier, GD_ARRIVE_FROM_SCALE, GD_BEZIER, GD_MS } from './gd-motion';

export type Box = { x: number; y: number; width: number; height: number };

/** The invert step for an element that moved: from where it was, as an offset from where it is now. */
export const flipTranslate = (first: Box, last: Box) => ({
  x: first.x - last.x,
  y: first.y - last.y,
});

/** The invert step for one that moved and resized (the ring's flight, today.html line 701): centre to centre, and the width ratio. */
export const flipTransform = (first: Box, last: Box) => ({
  x: first.x + first.width / 2 - last.x - last.width / 2,
  y: first.y + first.height / 2 - last.y - last.height / 2,
  scale: first.width / last.width,
});

/** A box with no width was not on screen before: the element arrives instead of moving. */
export const isArrival = (first: Box): boolean => first.width === 0;

export const hasMoved = (first: Box, last: Box): boolean =>
  first.x !== last.x || first.y !== last.y;

/** Web keyframes: the inverted transform, then none. */
export const flipKeyframes = (first: Box, last: Box, resize = false): GdKeyframe[] => {
  if (!resize) {
    const { x, y } = flipTranslate(first, last);
    return [{ transform: `translate(${x}px,${y}px)` }, { transform: 'none' }];
  }
  const { x, y, scale } = flipTransform(first, last);
  return [{ transform: `translate(${x}px,${y}px) scale(${scale})` }, { transform: 'none' }];
};

/** New arrivals fade and scale in from .5 over 300 ms `OUT` (10.5). */
export const arriveAnimation = {
  keyframes: [
    { opacity: 0, transform: `scale(${GD_ARRIVE_FROM_SCALE})` },
    { opacity: 1, transform: 'none' },
  ] satisfies GdKeyframe[],
  dur: GD_MS.arrive,
  ease: cssBezier(GD_BEZIER.scriptOut),
};
