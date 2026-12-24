import { gdAnimate, type GdKeyframe } from '../../glass-deck/gd-anim';
import { playGdFlip } from '../../glass-deck/gd-flip-web';
import { cssBezier, GD_BEZIER, GD_MS } from '../../glass-deck/gd-motion';
import { gdSpringCurve, gdSpringEasing } from '../../glass-deck/gd-spring-curve';
import { TOAST_MOTION } from '../toast-layout';

type Mode = { reduced: boolean };

const BELOW = `translateY(${TOAST_MOTION.rise}px)`;
const EASE = cssBezier(GD_BEZIER.ease);

export const arriveToast = (el: HTMLElement, mode: Mode): void => {
  void gdAnimate(
    el,
    [{ transform: BELOW }, { transform: 'none' }],
    { dur: gdSpringCurve('layout').durationMs, ease: gdSpringEasing('layout') },
    mode,
  );
  void gdAnimate(el, [{ opacity: 0 }, { opacity: 1 }], { dur: GD_MS.move, ease: EASE }, mode);
};

const goAway = async (
  el: HTMLElement,
  slide: GdKeyframe[],
  fromOpacity: number,
  mode: Mode,
): Promise<void> => {
  const dur = TOAST_MOTION.leaveMs;
  await Promise.all([
    gdAnimate(el, slide, { dur, ease: cssBezier(GD_BEZIER.scriptIn), fill: 'forwards' }, mode),
    gdAnimate(
      el,
      [{ opacity: fromOpacity }, { opacity: 0 }],
      { dur, ease: EASE, fill: 'forwards' },
      mode,
    ),
  ]);
};

export const leaveToast = (el: HTMLElement, mode: Mode): Promise<void> =>
  goAway(el, [{ transform: 'none' }, { transform: BELOW }], 1, mode);

export const flyToast = (
  el: HTMLElement,
  from: { dx: number; opacity: number },
  to: number,
  mode: Mode,
): Promise<void> =>
  goAway(
    el,
    [{ transform: `translateX(${from.dx}px)` }, { transform: `translateX(${to}px)` }],
    from.opacity,
    mode,
  );

export const toastLift = (el: HTMLElement): number | null =>
  el.offsetParent instanceof HTMLElement ? el.offsetParent.offsetHeight - el.offsetTop : null;

export const settleToast = (el: HTMLElement, rise: number, mode: Mode): void => {
  const stack = el.offsetParent;
  const lift = toastLift(el);
  if (stack === null || lift === null) return;
  const box = el.getBoundingClientRect();
  const drift = box.top - (stack.getBoundingClientRect().bottom - lift);
  const first = { x: box.left, y: box.top + drift + rise, width: box.width, height: box.height };
  void playGdFlip(el, first, mode);
};
