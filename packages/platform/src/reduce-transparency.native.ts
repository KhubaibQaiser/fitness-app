import { useSyncExternalStore } from 'react';
import { AccessibilityInfo } from 'react-native';
import type { GlassAccessibility } from './reduce-transparency';
import { useSolidBars } from './reduce-transparency-store';

export { SOLID_BARS_KEY, setSolidBars, useSolidBars } from './reduce-transparency-store';
export type { GlassAccessibility } from './reduce-transparency';

/**
 * iOS Reduce Transparency and darker system colours, and Android high text contrast, kept live. React
 * Native answers `false` for the other platform's settings and never fires their events, so one file
 * serves both.
 */
type System = { reduceTransparency: boolean; darkerColors: boolean; highTextContrast: boolean };

let system: System = { reduceTransparency: false, darkerColors: false, highTextContrast: false };
const subscribers = new Set<() => void>();

const set = (key: keyof System, value: boolean) => {
  if (system[key] === value) return;
  system = { ...system, [key]: value };
  subscribers.forEach((notify) => notify());
};

const watch = (
  key: keyof System,
  event: 'reduceTransparencyChanged' | 'darkerSystemColorsChanged' | 'highTextContrastChanged',
  read: () => Promise<boolean>,
) => {
  AccessibilityInfo.addEventListener(event, (value: boolean) => set(key, value));
  read().then(
    (value) => set(key, value),
    (cause: unknown) => {
      // Unknown means we can't promise the person hasn't turned transparency off: show solid bars.
      set(key, true);
      console.error(new Error(`glass: reading ${key} failed, showing solid bars`, { cause }));
    },
  );
};

// One listener per setting for the app's lifetime, started at import (as `useReducedMotion` does).
watch('reduceTransparency', 'reduceTransparencyChanged', () =>
  AccessibilityInfo.isReduceTransparencyEnabled(),
);
watch('darkerColors', 'darkerSystemColorsChanged', () =>
  AccessibilityInfo.isDarkerSystemColorsEnabled(),
);
watch('highTextContrast', 'highTextContrastChanged', () =>
  AccessibilityInfo.isHighTextContrastEnabled(),
);

const subscribe = (notify: () => void) => {
  subscribers.add(notify);
  return () => {
    subscribers.delete(notify);
  };
};

const getSnapshot = () => system;

export const useGlassAccessibility = (): GlassAccessibility => {
  const now = useSyncExternalStore(subscribe, getSnapshot);
  return {
    reduceTransparency: now.reduceTransparency,
    highContrast: now.darkerColors || now.highTextContrast,
    solidBars: useSolidBars(),
  };
};

/** Exposed for tests. */
export const glassSystemStore = { subscribe, getSnapshot };
