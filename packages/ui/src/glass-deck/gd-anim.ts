import { cssBezier, GD_BEZIER, GD_MS, scaleMs } from './gd-motion';

export type GdKeyframe = Record<string, string | number>;

export type GdAnimOptions = {
  /** ms at `k = 1`; default 220. */
  dur?: number;
  /** CSS timing function; default the script's `OUT`. */
  ease?: string;
  delay?: number;
  fill?: FillMode;
};

export type GdResolvedAnim = {
  keyframes: GdKeyframe[];
  duration: number;
  easing: string;
  delay: number;
  fill: FillMode;
};

/**
 * The prototype's `anim()` before it calls `element.animate` (today.html line 629; doc 10.6). Reduced motion
 * keeps only the opacity of each keyframe, over 120 ms `linear` with no delay, and returns `null` when no
 * keyframe has opacity (the animation is skipped). Otherwise duration and delay take the factor `k`.
 */
export const resolveAnim = (
  keyframes: GdKeyframe[],
  {
    dur = 220,
    ease = cssBezier(GD_BEZIER.scriptOut),
    delay = 0,
    fill = 'backwards',
  }: GdAnimOptions,
  { reduced, k = 1 }: { reduced: boolean; k?: number },
): GdResolvedAnim | null => {
  if (reduced) {
    if (!keyframes.some((frame) => 'opacity' in frame)) return null;
    return {
      keyframes: keyframes.map((frame) => ('opacity' in frame ? { opacity: frame.opacity } : {})),
      duration: GD_MS.reduced,
      easing: 'linear',
      delay: 0,
      fill,
    };
  }
  return { keyframes, duration: scaleMs(dur, k), easing: ease, delay: scaleMs(delay, k), fill };
};

/**
 * Web: runs `resolveAnim` on an element with Web Animations, the script's `anim()`. Resolves when it ends,
 * also when something cancels it (the caller replaced it: that is an `AbortError`); any other failure throws.
 */
export const gdAnimate = async (
  el: Element,
  keyframes: GdKeyframe[],
  options: GdAnimOptions,
  mode: { reduced: boolean; k?: number },
): Promise<void> => {
  const run = resolveAnim(keyframes, options, mode);
  if (run === null) return;
  try {
    await el.animate(run.keyframes, {
      duration: run.duration,
      easing: run.easing,
      delay: run.delay,
      fill: run.fill,
    }).finished;
  } catch (error) {
    // A cancelled animation rejects `finished` with AbortError; that is the normal "replaced" case.
    if (!(error instanceof DOMException && error.name === 'AbortError')) throw error;
  }
};
