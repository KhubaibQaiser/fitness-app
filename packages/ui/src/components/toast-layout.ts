import { TOAST_MS, TOAST_WITH_ACTION_MS } from '../motion/dismiss-timer';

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
