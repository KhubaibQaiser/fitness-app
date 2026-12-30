import {
  GD_FAILED,
  GD_UNSURE,
  type GdStatus,
} from '../../glass-deck/gd-status-disc/gd-status-disc-props';
import { TOAST_MS, TOAST_WITH_ACTION_MS } from '../../motion/dismiss-timer';

/** motion.md §5.11, as amended by ADR-0030: two cards, then the next waits. */
export const TOAST_VISIBLE = 2;

/** A short message stays narrow. Past this, the text wraps to two lines and then ellipsizes. */
export const TOAST_MAX_WIDTH = 400;

/** The web dock's height (`shell-styles.ts`). A phone toast sits 16 px above it. */
const DOCK_PX = 84;
const PHONE_INSET = 16;
const DESKTOP_INSET = 16;

export const toastBottomOffset = (desktop: boolean): number =>
  desktop ? DESKTOP_INSET : DOCK_PX + PHONE_INSET;

export const toastRightOffset = (desktop: boolean): number =>
  desktop ? DESKTOP_INSET : PHONE_INSET;

export const toastDuration = (hasAction: boolean): number =>
  hasAction ? TOAST_WITH_ACTION_MS : TOAST_MS;

export type ToastVariant = 'info' | 'warning' | 'error' | 'success';

/** `toast()` with no variant is info. Anything else Tamagui might set stays info too. */
export const toastVariant = (type: string | undefined): ToastVariant =>
  type === 'warning' || type === 'error' || type === 'success' ? type : 'info';

export const TOAST_LOOK = {
  radius: 24,
  minHeight: 48,
  padY: 10,
  padStart: 16,
  padStartPlain: 20,
  padEnd: 20,
  gap: 8,
  stackGap: 8,
  twoLineHeight: 60,
  lines: { title: 2, detail: 3 },
  ring: 1.5,
  badge: { size: 28, marginStart: -6, marginEnd: 2, twoLineTop: 5 },
  check: { twoLineTop: 1 },
  action: { minHeight: 44, padX: 10, radius: 14, marginY: -8, marginStart: 4, marginEnd: -10 },
} as const;

export const TOAST_STAY = {
  padTop: 10,
  padBottom: 6,
  padStart: 16,
  padEnd: 8,
  wordsTop: 4,
  wordsMinHeight: 36,
  button: { marginTop: -8, marginBottom: -2, marginStart: -10 },
  close: { size: 44, marginTop: -8, marginEnd: -4 },
} as const;

export const TOAST_MOTION = {
  rise: 16,
  leaveMs: 180,
  drawDelayMs: 120,
  heldScale: 1.02,
  dragFrom: 10,
  flyPast: 72,
  flyGap: 48,
  dragFade: 260,
  dragFloor: 0.2,
} as const;

export type ToastMark = { kind: 'check' } | ({ kind: 'badge' } & GdStatus);

const MARKS: Record<ToastVariant, ToastMark | null> = {
  info: null,
  success: { kind: 'check' },
  warning: { kind: 'badge', ...GD_UNSURE },
  error: { kind: 'badge', ...GD_FAILED },
};

export const toastMark = (variant: ToastVariant): ToastMark | null => MARKS[variant];

export const toastPlace = (index: number, count: number): number | null => {
  const waiting = Math.max(0, count - TOAST_VISIBLE);
  return index < waiting ? null : index - waiting;
};

export const toastDragOpacity = (dx: number): number =>
  Math.max(TOAST_MOTION.dragFloor, 1 - Math.abs(dx) / TOAST_MOTION.dragFade);

export const toastFlyTo = (dx: number, width: number): number | null =>
  Math.abs(dx) > TOAST_MOTION.flyPast ? Math.sign(dx) * (width + TOAST_MOTION.flyGap) : null;
