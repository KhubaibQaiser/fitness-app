import {
  isBirthDateInRange,
  isMeasuredOnInRange,
  isTargetDateInRange,
} from '@gymos/modules/coaching';
import { validationProblem } from './problems';

type SentDate = { path: string[]; value: string | undefined };

export const requireDatesInRange = async (
  sent: { dob?: SentDate; targetDate?: SentDate; recordedOn?: SentDate },
  today: () => Promise<string>,
): Promise<void> => {
  const dob = sent.dob?.value;
  const targetDate = sent.targetDate?.value;
  const recordedOn = sent.recordedOn?.value;
  if (dob === undefined && targetDate === undefined && recordedOn === undefined) return;
  const day = await today();
  const issues = [
    ...(sent.dob && dob !== undefined && !isBirthDateInRange(dob, day)
      ? [{ path: sent.dob.path, message: 'Must be today or earlier, at most 120 years ago' }]
      : []),
    ...(sent.targetDate && targetDate !== undefined && !isTargetDateInRange(targetDate, day)
      ? [{ path: sent.targetDate.path, message: 'Must be after today, at most 5 years ahead' }]
      : []),
    ...(sent.recordedOn && recordedOn !== undefined && !isMeasuredOnInRange(recordedOn, day)
      ? [{ path: sent.recordedOn.path, message: 'Must be today or earlier, at most 10 years ago' }]
      : []),
  ];
  if (issues.length > 0) throw validationProblem(issues);
};
