import type { FailedSave } from '../../api/failed-save';
import { createKeptSends } from '../shell/kept-sends';
import type { CheckInUnits, CheckInValues } from './check-in-fields';
import type { CheckInTry } from './use-check-in-form';

export const keptCheckIns = createKeptSends<{
  values: CheckInValues;
  initial: CheckInValues;
  units: CheckInUnits;
  newestBefore: string | undefined;
  lastTry: CheckInTry | null;
  sending: object;
}>();

export const changedValues = ({
  values,
  initial,
}: {
  values: CheckInValues;
  initial: CheckInValues;
}): Partial<CheckInValues> =>
  Object.fromEntries(
    Object.entries(values).filter(
      ([field, value]) => new Map(Object.entries(initial)).get(field) !== value,
    ),
  );

export const checkInFailedSave = (href: string) =>
  ({
    place: { name: 'check-in', href },
    words: {
      failed: "The check-in wasn't saved.",
      unsure: 'The check-in may not be saved.',
      saved: 'Check-in saved',
    },
    isRepeatSafe: false,
  }) satisfies FailedSave;

export const adjustmentFailedSave = (href: string) =>
  ({
    place: { name: 'check-in', href },
    words: {
      failed: "The adjustment wasn't applied.",
      unsure: 'The adjustment may not be applied.',
      saved: 'Adjustment applied',
    },
    isRepeatSafe: false,
  }) satisfies FailedSave;
