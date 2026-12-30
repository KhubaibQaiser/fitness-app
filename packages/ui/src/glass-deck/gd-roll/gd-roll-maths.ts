import type { GdKeyframe } from '../gd-anim';
import { cssBezier, GD_BEZIER, GD_MS, GD_ROLL_TRAVEL } from '../gd-motion';

/** 1 rolls down (a falling count), -1 rolls up (a rising one, or a new word that is not a number). */
export type RollDir = 1 | -1;

/** The prototype's `+v < +old` (today.html line 639): not a number compares false, so a new word rolls up. */
export const rollDirection = (previous: string, next: string): RollDir =>
  Number(next) < Number(previous) ? 1 : -1;

export type RollState = { value: string; previous: string | null; dir: RollDir; count: number };

/**
 * The next state when `value` arrives. The first value, and any value set before the screen is ready
 * (`ready` false), shows with no roll: `previous` stays null. `count` goes up on each change so the
 * view can restart.
 */
export const nextRollState = (state: RollState, value: string, ready: boolean): RollState =>
  value === state.value
    ? state
    : {
        value,
        previous: ready ? state.value : null,
        dir: rollDirection(state.value, value),
        count: state.count + 1,
      };

export const firstRollState = (value: string): RollState => ({
  value,
  previous: null,
  dir: -1,
  count: 0,
});

/** Web keyframes (10.4): old leaves 80% of its height in 200 ms `IN`; new arrives from 80% on the other side in 260 ms `OUT`. */
export const rollWebAnimations = (dir: RollDir) => {
  const pct = GD_ROLL_TRAVEL * 100;
  return {
    out: {
      keyframes: [
        { transform: 'none', opacity: 1 },
        { transform: `translateY(${dir * pct}%)`, opacity: 0 },
      ] satisfies GdKeyframe[],
      dur: GD_MS.rollOut,
      ease: cssBezier(GD_BEZIER.scriptIn),
      fill: 'both' as const,
    },
    in: {
      keyframes: [
        { transform: `translateY(${-dir * pct}%)`, opacity: 0 },
        { transform: 'none', opacity: 1 },
      ] satisfies GdKeyframe[],
      dur: GD_MS.rollIn,
      ease: cssBezier(GD_BEZIER.scriptOut),
      fill: 'backwards' as const,
    },
  };
};

/** Native travel in px: the old figure ends at `out`, the new one starts at `in` (the other side). */
export const rollTravelPx = (dir: RollDir, lineHeight: number) => ({
  out: dir * GD_ROLL_TRAVEL * lineHeight,
  in: -dir * GD_ROLL_TRAVEL * lineHeight,
});
