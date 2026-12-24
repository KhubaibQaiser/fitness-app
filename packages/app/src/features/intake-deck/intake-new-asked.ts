import { useSyncExternalStore } from 'react';

let asked = 0;
const listeners = new Set<() => void>();

export const askForNewIntake = (): void => {
  asked += 1;
  for (const listener of listeners) listener();
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export const useNewIntakeAsked = (): number =>
  useSyncExternalStore(
    subscribe,
    () => asked,
    () => 0,
  );
