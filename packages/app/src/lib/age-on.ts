import { calendarDateOf } from './format/dates';

export const ageOn = (dob: string, today: string): number | null => {
  const born = calendarDateOf(dob);
  const now = calendarDateOf(today);
  if (born === null || now === null || born > now) return null;
  const before =
    now.getUTCMonth() < born.getUTCMonth() ||
    (now.getUTCMonth() === born.getUTCMonth() && now.getUTCDate() < born.getUTCDate());
  return now.getUTCFullYear() - born.getUTCFullYear() - (before ? 1 : 0);
};
