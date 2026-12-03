import { duration, type EasingToken } from './tokens';

type Leg = { ms: number; easing: EasingToken };

/**
 * The list-row motion's timing (F5e, O74 values): a row leaves at `fast` with exit easing, and the rows
 * below close the gap, or make room for a row that grew, at `base` with standard easing. Reduced motion:
 * the rows snap (`move` is null) and the leaving row keeps a 120 ms fade. Both platforms read this.
 */
export const listRowTiming = (reduced: boolean): { exit: Leg; move: Leg | null } =>
  reduced
    ? { exit: { ms: duration.reducedFade, easing: 'exit' }, move: null }
    : {
        exit: { ms: duration.fast, easing: 'exit' },
        move: { ms: duration.base, easing: 'standard' },
      };
