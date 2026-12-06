import { useSyncExternalStore } from 'react';
import { clampHour, hourOfDay } from './sky-maths';

/** Server render and first paint: midday, so markup is the same on server and client. */
const SERVER_HOUR = 13;

let hourAtLoad: number | undefined;

const noSubscribe = () => () => undefined;

/**
 * The hour the sky stands at. Read once from the device clock when first needed and held, as the
 * prototype does ("reads the clock once at load"); when a native app re-places the light while it stays
 * open is shared design.md open point 22 and not decided, so it does not move.
 */
export const useSkyHour = (): number =>
  useSyncExternalStore(
    noSubscribe,
    () => (hourAtLoad ??= clampHour(hourOfDay(new Date()))),
    () => SERVER_HOUR,
  );
