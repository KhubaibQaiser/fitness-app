import { clampKcal } from './pace-slider-math';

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
