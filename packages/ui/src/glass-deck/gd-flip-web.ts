import { gdAnimate } from './gd-anim';
import { arriveAnimation, flipKeyframes, hasMoved, isArrival, type Box } from './gd-flip';
import { gdSpringCurve, gdSpringEasing } from './gd-spring-curve';

/**
 * Web: plays one element's move from where it was (`first`, measured before the change) to where it now
 * is, on the layout spring; an element that was not on screen arrives instead. Under reduced motion a move
 * is a cut and an arrival a 120 ms fade (the `anim()` rule). `resize` also scales by the width ratio.
 */
export const playGdFlip = (
  el: HTMLElement,
  first: Box,
  mode: { reduced: boolean },
  resize = false,
) => {
  const rect = el.getBoundingClientRect();
  const last: Box = { x: rect.left, y: rect.top, width: rect.width, height: rect.height };
  if (isArrival(first)) return gdAnimate(el, arriveAnimation.keyframes, arriveAnimation, mode);
  if (!hasMoved(first, last)) return Promise.resolve();
  return gdAnimate(
    el,
    flipKeyframes(first, last, resize),
    { dur: gdSpringCurve('layout').durationMs, ease: gdSpringEasing('layout') },
    mode,
  );
};
