import { beforeEach, describe, expect, it, vi } from 'vitest';
import { storage } from './storage';
import {
  setToastSounds,
  setToastVibration,
  TOAST_SOUNDS_KEY,
  TOAST_VIBRATION_KEY,
  toastSoundsStore,
  toastVibrationStore,
} from './toast-feedback-store';

describe('what a toast does on this device (ADR-0030)', () => {
  beforeEach(() => {
    storage.removeItem(TOAST_SOUNDS_KEY);
    storage.removeItem(TOAST_VIBRATION_KEY);
  });

  it('starts with vibration on and sounds off', () => {
    expect(toastVibrationStore.getSnapshot()).toBe(true);
    expect(toastSoundsStore.getSnapshot()).toBe(false);
  });

  it('keeps each choice apart, on this device', () => {
    setToastVibration(false);
    expect(storage.getItem(TOAST_VIBRATION_KEY)).toBe('0');
    expect(toastVibrationStore.getSnapshot()).toBe(false);
    expect(toastSoundsStore.getSnapshot()).toBe(false);
    setToastSounds(true);
    expect(storage.getItem(TOAST_SOUNDS_KEY)).toBe('1');
    expect(toastSoundsStore.getSnapshot()).toBe(true);
  });

  it('tells subscribers, and stops after unsubscribe', () => {
    const notify = vi.fn();
    const off = toastSoundsStore.subscribe(notify);
    setToastSounds(true);
    off();
    setToastSounds(false);
    expect(notify).toHaveBeenCalledTimes(1);
  });
});
