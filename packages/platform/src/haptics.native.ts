import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';
import {
  HAPTIC_MAP,
  shouldFire,
  type AndroidHaptic,
  type HapticEvent,
  type IosHaptic,
  type IosImpact,
  type IosNotification,
} from './haptics-map';

const IMPACT: Record<IosImpact, Haptics.ImpactFeedbackStyle> = {
  light: Haptics.ImpactFeedbackStyle.Light,
  medium: Haptics.ImpactFeedbackStyle.Medium,
  rigid: Haptics.ImpactFeedbackStyle.Rigid,
};

const NOTIFICATION: Record<IosNotification, Haptics.NotificationFeedbackType> = {
  success: Haptics.NotificationFeedbackType.Success,
  warning: Haptics.NotificationFeedbackType.Warning,
  error: Haptics.NotificationFeedbackType.Error,
};

const ANDROID: Record<AndroidHaptic, Haptics.AndroidHaptics> = {
  'segment-tick': Haptics.AndroidHaptics.Segment_Tick,
  'segment-frequent-tick': Haptics.AndroidHaptics.Segment_Frequent_Tick,
  reject: Haptics.AndroidHaptics.Reject,
  confirm: Haptics.AndroidHaptics.Confirm,
  'drag-start': Haptics.AndroidHaptics.Drag_Start,
  'gesture-end': Haptics.AndroidHaptics.Gesture_End,
};

let lastStepAt = Number.NEGATIVE_INFINITY;

const ios = (plan: IosHaptic): Promise<void> => {
  switch (plan.kind) {
    case 'selection':
      return Haptics.selectionAsync();
    case 'impact':
      return Haptics.impactAsync(IMPACT[plan.style]);
    case 'notification':
      return Haptics.notificationAsync(NOTIFICATION[plan.type]);
    default: {
      const unknown: never = plan;
      throw new Error(`haptic: no iOS mapping for ${JSON.stringify(unknown)}`);
    }
  }
};

/**
 * The one way to fire a haptic (motion.md §3.6). Never for taps, navigation, tabs, scrolling,
 * toasts or sheets. Haptics are not motion, so Reduce Motion leaves them on; iOS itself silences
 * them in Low Power Mode or when system haptics are off.
 */
export const haptic = (event: HapticEvent): void => {
  const now = Date.now();
  if (!shouldFire(event, now, lastStepAt)) return;
  if (event === 'step') lastStepAt = now;
  const plan = HAPTIC_MAP[event];
  const fired =
    Platform.OS === 'android'
      ? Haptics.performAndroidHapticsAsync(ANDROID[plan.android])
      : ios(plan.ios);
  fired.catch((cause: unknown) => {
    throw new Error(`haptic('${event}') failed on ${Platform.OS}`, { cause });
  });
};

export type { HapticEvent } from './haptics-map';
