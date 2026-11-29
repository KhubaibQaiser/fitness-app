import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { haptic as webHaptic } from './haptics';
import { HAPTIC_EVENTS, HAPTIC_MAP, shouldFire, STEP_THROTTLE_MS } from './haptics-map';

const calls = vi.hoisted(() => ({ os: 'ios', log: [] as string[] }));

vi.mock('react-native', () => ({
  Platform: {
    get OS() {
      return calls.os;
    },
  },
}));

vi.mock('expo-haptics', () => {
  const record = (name: string) => (arg?: string) => {
    calls.log.push(arg === undefined ? name : `${name}:${arg}`);
    return Promise.resolve();
  };
  // The enums carry the same string values as expo-haptics 58.
  return {
    selectionAsync: record('selection'),
    impactAsync: record('impact'),
    notificationAsync: record('notification'),
    performAndroidHapticsAsync: record('android'),
    ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Rigid: 'rigid' },
    NotificationFeedbackType: { Success: 'success', Warning: 'warning', Error: 'error' },
    AndroidHaptics: {
      Segment_Tick: 'segment-tick',
      Segment_Frequent_Tick: 'segment-frequent-tick',
      Reject: 'reject',
      Confirm: 'confirm',
      Drag_Start: 'drag-start',
      Gesture_End: 'gesture-end',
    },
  };
});

const fireAll = async (os: 'ios' | 'android') => {
  vi.resetModules();
  calls.os = os;
  calls.log = [];
  const { haptic } = await import('./haptics.native');
  for (const event of HAPTIC_EVENTS) {
    vi.advanceTimersByTime(STEP_THROTTLE_MS);
    haptic(event);
  }
  return calls.log;
};

describe('haptic mapping (motion.md §3.6)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('has exactly the eight semantic events, and none for taps, navigation, tabs, scrolling, toasts or sheets', () => {
    expect(HAPTIC_EVENTS).toEqual([
      'select',
      'step',
      'bound',
      'success',
      'attention',
      'error',
      'lift',
      'drop',
    ]);
    expect(Object.keys(HAPTIC_MAP).sort()).toEqual([...HAPTIC_EVENTS].sort());
  });

  it('maps every event on iOS to the expo-haptics call the table names', async () => {
    expect(await fireAll('ios')).toEqual([
      'selection',
      'selection',
      'impact:rigid',
      'notification:success',
      'notification:warning',
      'notification:error',
      'impact:medium',
      'impact:light',
    ]);
  });

  it('maps every event on Android to performAndroidHapticsAsync', async () => {
    expect(await fireAll('android')).toEqual([
      'android:segment-tick',
      'android:segment-frequent-tick',
      'android:reject',
      'android:confirm',
      'android:reject',
      'android:reject',
      'android:drag-start',
      'android:gesture-end',
    ]);
  });

  it('throttles step ticks to one per 50 ms, and nothing else', async () => {
    expect(shouldFire('step', 1049, 1000)).toBe(false);
    expect(shouldFire('step', 1050, 1000)).toBe(true);
    expect(shouldFire('select', 1001, 1000)).toBe(true);

    vi.resetModules();
    calls.os = 'ios';
    calls.log = [];
    const { haptic } = await import('./haptics.native');
    haptic('step');
    haptic('step');
    vi.advanceTimersByTime(STEP_THROTTLE_MS);
    haptic('step');
    expect(calls.log).toEqual(['selection', 'selection']);
  });

  it('is a no-op on web that never loads expo-haptics', () => {
    calls.log = [];
    for (const event of HAPTIC_EVENTS) expect(() => webHaptic(event)).not.toThrow();
    expect(calls.log).toEqual([]);
    const source = readFileSync(new URL('./haptics.ts', import.meta.url), 'utf8');
    expect(source).not.toMatch(/from 'expo-haptics'/);
  });
});
