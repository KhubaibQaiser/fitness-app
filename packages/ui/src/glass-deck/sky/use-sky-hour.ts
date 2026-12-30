import { useSyncExternalStore } from 'react';
import { getSkyHour, refreshSkyHour, subscribeSkyHour } from './sky-hour-store';

/** Server render and first paint: midday, so markup is the same on server and client. */
const SERVER_HOUR = 13;

const subscribe = (onChange: () => void) => {
  const onVisible = () => {
    if (document.visibilityState === 'visible') refreshSkyHour();
  };
  document.addEventListener('visibilitychange', onVisible);
  const unsubscribe = subscribeSkyHour(onChange);
  return () => {
    document.removeEventListener('visibilitychange', onVisible);
    unsubscribe();
  };
};

/**
 * Web: the hour the sky stands at. Read from the clock on load and again when the tab becomes visible
 * (ruling O237); between those it holds. Native: `use-sky-hour.native.ts`.
 */
export const useSkyHour = (): number =>
  useSyncExternalStore(subscribe, getSkyHour, () => SERVER_HOUR);
