import type { FailedSave } from '../../api/failed-save';
import { createKeptSends } from '../shell/kept-sends';
import type { CheckInValues } from './check-in-fields';

export const keptCheckIns = createKeptSends<{
  values: CheckInValues;
  newestBefore: string | undefined;
}>();

export const checkInFailedSave = (href: string): FailedSave => ({
  place: { name: 'check-in', href },
  words: {
    failed: "The check-in wasn't saved.",
    unsure: 'The check-in may not be saved.',
    saved: 'Check-in saved',
  },
  isRepeatSafe: false,
});

export const adjustmentFailedSave = (href: string): FailedSave => ({
  place: { name: 'check-in', href },
  words: {
    failed: "The adjustment wasn't applied.",
    unsure: 'The adjustment may not be applied.',
    saved: 'Adjustment applied',
  },
  isRepeatSafe: false,
});
