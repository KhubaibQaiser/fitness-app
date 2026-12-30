import { clampHour, hourOfDay } from './sky-maths';

/**
 * The hour the sky stands at, from the device clock. Read when first needed, then again only when
 * `refreshSkyHour` is called (the screen came back into view, ruling O237). Same sum as ever: clamped hour
 * with minutes as a fraction.
 */
const readHour = () => clampHour(hourOfDay(new Date()));

let hour: number | undefined;
const listeners = new Set<() => void>();

export const getSkyHour = (): number => (hour ??= readHour());

/** Reads the clock again; tells listeners only when the hour is not the one held. */
export const refreshSkyHour = (): void => {
  const next = readHour();
  if (next === hour) return;
  hour = next;
  for (const listener of listeners) listener();
};

export const subscribeSkyHour = (listener: () => void): (() => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

/** Test only: forget the held hour. */
export const resetSkyHour = (): void => {
  hour = undefined;
};
