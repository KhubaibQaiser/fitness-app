import { todayIso, toIso } from './calendar-math';

/** Local calendar date — never UTC-shift a DOB or scheduled_for. */
export const toCalendarDate = (value: Date): string =>
  toIso(value.getFullYear(), value.getMonth(), value.getDate());

export const todayCalendarDate = (): string => todayIso();

export const calendarDateYearsAgo = (years: number): string => {
  const date = new Date();
  return toIso(date.getFullYear() - years, date.getMonth(), date.getDate());
};
