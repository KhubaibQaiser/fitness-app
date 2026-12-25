'use client';

import { useSyncExternalStore } from 'react';
import { storage } from './storage';

export const TOAST_VIBRATION_KEY = 'gymos.toastVibration';
export const TOAST_SOUNDS_KEY = 'gymos.toastSounds';

const deviceChoice = (key: string, initial: boolean) => {
  const subscribers = new Set<() => void>();
  return {
    subscribe: (notify: () => void) => {
      subscribers.add(notify);
      return () => {
        subscribers.delete(notify);
      };
    },
    getSnapshot: () => {
      const kept = storage.getItem(key);
      return kept === null ? initial : kept === '1';
    },
    getServerSnapshot: () => initial,
    set: (on: boolean) => {
      storage.setItem(key, on ? '1' : '0');
      subscribers.forEach((notify) => notify());
    },
  };
};

export const toastVibrationStore = deviceChoice(TOAST_VIBRATION_KEY, true);
export const toastSoundsStore = deviceChoice(TOAST_SOUNDS_KEY, false);

export const setToastVibration = toastVibrationStore.set;
export const setToastSounds = toastSoundsStore.set;

const useChoice = (store: ReturnType<typeof deviceChoice>) =>
  useSyncExternalStore(store.subscribe, store.getSnapshot, store.getServerSnapshot);

export const useToastVibration = () => useChoice(toastVibrationStore);
export const useToastSounds = () => useChoice(toastSoundsStore);
