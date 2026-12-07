import { useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import { getSkyHour, refreshSkyHour, subscribeSkyHour } from './sky-hour-store';

const subscribe = (onChange: () => void) => {
  const app = AppState.addEventListener('change', (state) => {
    if (state === 'active') refreshSkyHour();
  });
  const unsubscribe = subscribeSkyHour(onChange);
  return () => {
    app.remove();
    unsubscribe();
  };
};

/**
 * Native: the hour the sky stands at. Read from the clock on load and again when the app returns to the
 * foreground (ruling O237); a screen gaining focus calls `refreshSkyHour`. Between those it holds. Web:
 * `use-sky-hour.ts`.
 */
export const useSkyHour = (): number => useSyncExternalStore(subscribe, getSkyHour, getSkyHour);
