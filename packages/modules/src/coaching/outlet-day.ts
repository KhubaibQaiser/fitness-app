import { DateTime } from 'luxon';
import { isoDate, parseDbTimestamp } from '@gymos/db';

/** The calendar day (YYYY-MM-DD) of a stored instant in an outlet's timezone. */
export const outletDayOf = (instant: string | Date, zone: string): string => {
  const local = parseDbTimestamp(instant).setZone(zone);
  if (!local.isValid) throw new Error(`invalid outlet timezone: ${zone}`);
  return isoDate(local);
};

/** Whole days from `from` to `to`, both YYYY-MM-DD. */
export const daysBetween = (from: string, to: string): number => {
  const days = DateTime.fromISO(to, { zone: 'utc' }).diff(
    DateTime.fromISO(from, { zone: 'utc' }),
    'days',
  ).days;
  if (!Number.isInteger(days)) throw new Error(`not a calendar date: ${from}`);
  return days;
};

/** Each outlet's calendar day (YYYY-MM-DD) at `now`, one lookup per timezone. */
export const outletToday = (now: DateTime): ((zone: string) => string) => {
  const byZone = new Map<string, string>();
  return (zone) => {
    let today = byZone.get(zone);
    if (today === undefined) {
      const local = now.setZone(zone);
      if (!local.isValid) throw new Error(`invalid outlet timezone: ${zone}`);
      today = isoDate(local);
      byZone.set(zone, today);
    }
    return today;
  };
};
