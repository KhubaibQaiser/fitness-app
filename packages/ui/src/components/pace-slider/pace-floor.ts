import { clampKcal, kcalToT, stepKcal } from './pace-slider-math';

/** The kcal the thumb may reach: the track's range, but never below the client's floor (O66). */
export const paceRange = (
  min: number,
  max: number,
  floor: number | undefined,
): { lo: number; hi: number } => {
  const lo = Math.min(min, max);
  const hi = Math.max(min, max);
  return { lo: floor === undefined ? lo : Math.min(hi, Math.max(lo, floor)), hi };
};

/** A requested kcal, stopped at the floor. */
export const stopAtFloor = (kcal: number, min: number, max: number, floor: number | undefined) => {
  const { lo, hi } = paceRange(min, max, floor);
  const next = clampKcal(kcal, lo, hi);
  return { kcal: next, atFloor: floor !== undefined && next <= floor };
};

/**
 * Where the floor marker sits, or null when the floor is outside the track (GAIN and MAINTAIN, where it is
 * below the whole range): main drew it only in range (review B5).
 */
export const floorPosition = (
  floor: number | undefined,
  min: number,
  max: number,
  invert: boolean,
): number | null => {
  if (floor === undefined || floor < Math.min(min, max) || floor > Math.max(min, max)) return null;
  return kcalToT(floor, min, max, invert);
};

/**
 * An arrow key's step: 25 kcal (100 with Shift) from any value, named stop or not, stopped at the floor.
 * No snapping: only a pointer snaps to a stop (review B4).
 */
export const keyStep = (
  value: number,
  direction: 1 | -1,
  amount: number,
  track: { min: number; max: number; invert: boolean; floor: number | undefined },
): number => {
  const lo = Math.min(track.min, track.max);
  const hi = Math.max(track.min, track.max);
  return stopAtFloor(stepKcal(value, lo, hi, track.invert, direction, amount), lo, hi, track.floor)
    .kcal;
};

export type PaceMessage = { kind: 'error' | 'warning' | 'note' | 'hint'; text: string };

/**
 * The line under the slider. At or below the floor it is the field error; beyond the furthest named
 * stop and a custom pace keep main's warnings (review B6); otherwise the drawn helper names the floor.
 */
export const paceMessage = (state: {
  value: number;
  floor: number | undefined;
  floorInRange: boolean;
  floorText: string;
  warning: 'none' | 'custom' | 'beyond' | 'floor';
  furthestLabel: string;
}): PaceMessage | null => {
  const { value, floor, floorText } = state;
  if (floor !== undefined && value === floor && state.floorInRange)
    return {
      kind: 'error',
      text: `At the floor. A faster pace would put the target under ${floorText} a day.`,
    };
  // The view's own "floor" warning counts too: it clamps the value up to its range on GAIN and MAINTAIN,
  // so the value alone can't show it went under (review 2, non-blocking 3).
  if ((floor !== undefined && value < floor) || state.warning === 'floor')
    return {
      kind: 'error',
      text:
        floor === undefined
          ? 'Below the calorie minimum for this client. Not recommended.'
          : `Below the ${floorText} minimum for this client. Not recommended.`,
    };
  if (state.warning === 'beyond')
    return {
      kind: 'warning',
      text:
        state.furthestLabel === ''
          ? 'Beyond the recommended pace. Review with the client.'
          : `Beyond the recommended ${state.furthestLabel} pace. Review with the client.`,
    };
  const helper = `The floor for this client is ${floorText} a day.`;
  // Main's "Custom pace" stays, and the drawn helper with it when the floor is on the track.
  if (state.warning === 'custom')
    return { kind: 'note', text: state.floorInRange ? `Custom pace. ${helper}` : 'Custom pace' };
  return state.floorInRange ? { kind: 'hint', text: helper } : null;
};

/**
 * Which row each stop label sits in: a label closer than `minGap` (a share of the track) to the last one
 * in the first row drops to a second row, so close stops never print over each other (Standard and
 * Aggressive sit about 5% of a LOSE track apart).
 */
export const labelRows = (positions: readonly number[], minGap = 0.16): (0 | 1)[] => {
  let last = Number.NEGATIVE_INFINITY;
  return [...positions]
    .map((t, i) => ({ t, i }))
    .sort((a, b) => a.t - b.t)
    .reduce<(0 | 1)[]>((rows, { t, i }) => {
      const row = t - last >= minGap ? 0 : 1;
      if (row === 0) last = t;
      rows[i] = row;
      return rows;
    }, []);
};

/** The tick a change earns (F4): `bound` on reaching the floor, `select` on landing on a named stop. */
export const paceHaptic = (
  previous: number,
  next: number,
  stops: readonly number[],
  floor: number | undefined,
): 'select' | 'bound' | null => {
  if (next === previous) return null;
  if (floor !== undefined && next <= floor) return 'bound';
  return stops.includes(next) ? 'select' : null;
};

/** Latin number-and-unit runs sit in an LTR isolate in native strings (kit-wide RTL rule). */
export const ltrIsolate = (text: string): string => `⁦${text}⁩`;
