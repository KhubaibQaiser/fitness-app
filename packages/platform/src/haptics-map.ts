import type { AndroidHaptics, ImpactFeedbackStyle, NotificationFeedbackType } from 'expo-haptics';

/**
 * The semantic haptic vocabulary (motion.md §3.6, rulings M7). There is deliberately no event for a
 * plain tap, navigation, a tab switch, scrolling, pull-to-refresh, a toast or a sheet: those never buzz.
 */
export const HAPTIC_EVENTS = [
  'select',
  'step',
  'bound',
  'success',
  'attention',
  'error',
  'lift',
  'drop',
] as const;

export type HapticEvent = (typeof HAPTIC_EVENTS)[number];

/** Only the expo-haptics values the table uses; the native file maps each to its enum member. */
export type IosImpact = Extract<`${ImpactFeedbackStyle}`, 'light' | 'medium' | 'rigid'>;
export type IosNotification = `${NotificationFeedbackType}`;
export type AndroidHaptic = Extract<
  `${AndroidHaptics}`,
  'segment-tick' | 'segment-frequent-tick' | 'reject' | 'confirm' | 'drag-start' | 'gesture-end'
>;

export type IosHaptic =
  | { kind: 'selection' }
  | { kind: 'impact'; style: IosImpact }
  | { kind: 'notification'; type: IosNotification };

/**
 * iOS uses expo-haptics' feedback generators. Android uses `performAndroidHapticsAsync`, which needs
 * no VIBRATE permission; its constants are API-gated, and an older phone feeling nothing is accepted
 * (no Vibrator fallback).
 */
export const HAPTIC_MAP: Record<HapticEvent, { ios: IosHaptic; android: AndroidHaptic }> = {
  select: { ios: { kind: 'selection' }, android: 'segment-tick' },
  step: { ios: { kind: 'selection' }, android: 'segment-frequent-tick' },
  bound: { ios: { kind: 'impact', style: 'rigid' }, android: 'reject' },
  success: { ios: { kind: 'notification', type: 'success' }, android: 'confirm' },
  attention: { ios: { kind: 'notification', type: 'warning' }, android: 'reject' },
  error: { ios: { kind: 'notification', type: 'error' }, android: 'reject' },
  lift: { ios: { kind: 'impact', style: 'medium' }, android: 'drag-start' },
  drop: { ios: { kind: 'impact', style: 'light' }, android: 'gesture-end' },
};

/** Discrete steps (grams stepper, chart scrub) tick per step, at most once per 50 ms. */
export const STEP_THROTTLE_MS = 50;

export const shouldFire = (event: HapticEvent, now: number, lastStepAt: number): boolean =>
  event !== 'step' || now - lastStepAt >= STEP_THROTTLE_MS;
