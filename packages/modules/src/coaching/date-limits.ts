import { eq, type SQL } from 'drizzle-orm';
import { DateTime, type DurationLike } from 'luxon';
import { isoDate, schema as s, type Db, type DbOrTx } from '@gymos/db';
import { outletToday } from './outlet-day';

const todayAt = async (db: DbOrTx, outlet: SQL): Promise<string> => {
  const [row] = await db
    .select({ timezone: s.outlets.timezone })
    .from(s.outlets)
    .leftJoin(s.clients, eq(s.clients.outletId, s.outlets.id))
    .where(outlet)
    .limit(1);
  if (!row) throw new Error('outlet not found');
  return outletToday(DateTime.utc())(row.timezone);
};

export const todayAtOutlet = (db: DbOrTx, outletId: string): Promise<string> =>
  todayAt(db, eq(s.outlets.id, outletId));

export const todayForClient = (db: Db, clientId: string): Promise<string> =>
  todayAt(db, eq(s.clients.id, clientId));

export const isBirthDateInRange = (dob: string, today: string): boolean =>
  dob <= today && dob >= isoDate(DateTime.fromISO(today).minus({ years: 120 }));

export const isTargetDateInRange = (targetDate: string, today: string): boolean =>
  targetDate > today && targetDate <= isoDate(DateTime.fromISO(today).plus({ years: 5 }));

const isBetween = (instant: string, back: DurationLike, ahead: DurationLike): boolean => {
  const at = DateTime.fromISO(instant);
  const now = DateTime.utc();
  return at >= now.minus(back) && at <= now.plus(ahead);
};

export const isMeasuredAtInRange = (recordedAt: string): boolean =>
  isBetween(recordedAt, { years: 10 }, { minutes: 5 });

export const isSignedAtInRange = (signedAt: string): boolean =>
  isBetween(signedAt, { years: 1 }, { hours: 24 });
