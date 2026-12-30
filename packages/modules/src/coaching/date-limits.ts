import { and, desc, eq, gte, lt, sql, type SQL } from 'drizzle-orm';
import { DateTime, type DurationLike } from 'luxon';
import { dbTimestampToMillis, iso, isoDate, schema as s, type Db, type DbOrTx } from '@gymos/db';
import { outletToday } from './outlet-day';

const zoneAt = async (db: DbOrTx, outlet: SQL): Promise<string> => {
  const [row] = await db
    .select({ timezone: s.outlets.timezone })
    .from(s.outlets)
    .leftJoin(s.clients, eq(s.clients.outletId, s.outlets.id))
    .where(outlet)
    .limit(1);
  if (!row) throw new Error('outlet not found');
  return row.timezone;
};

export const zoneForClient = (db: DbOrTx, clientId: string): Promise<string> =>
  zoneAt(db, eq(s.clients.id, clientId));

const todayAt = async (db: DbOrTx, outlet: SQL): Promise<string> =>
  outletToday(DateTime.utc())(await zoneAt(db, outlet));

export const todayAtOutlet = (db: DbOrTx, outletId: string): Promise<string> =>
  todayAt(db, eq(s.outlets.id, outletId));

export const todayForClient = (db: Db, clientId: string): Promise<string> =>
  todayAt(db, eq(s.clients.id, clientId));

export const measuredAtForClient = async (
  db: DbOrTx,
  clientId: string,
  measuredOn: string,
): Promise<string> => {
  const zone = await zoneForClient(db, clientId);
  const now = DateTime.utc();
  const today = outletToday(now)(zone);
  const day = DateTime.fromISO(measuredOn < today ? measuredOn : today, { zone });
  const moment = measuredOn < today ? day.set({ hour: 12 }) : now;
  const [latest] = await db
    .select({ recordedAt: s.vitals.recordedAt })
    .from(s.vitals)
    .where(
      and(
        eq(s.vitals.clientId, clientId),
        gte(s.vitals.recordedAt, iso(day.toUTC())),
        lt(s.vitals.recordedAt, iso(day.plus({ days: 1 }).startOf('day').toUTC())),
        s.vitalsNotReplaced(s.vitals.id),
      ),
    )
    .orderBy(desc(s.vitals.recordedAt))
    .limit(1);
  return latest && dbTimestampToMillis(latest.recordedAt) >= moment.toMillis()
    ? latest.recordedAt
    : iso(moment.toUTC());
};

export const isBirthDateInRange = (dob: string, today: string): boolean =>
  dob <= today && dob >= isoDate(DateTime.fromISO(today).minus({ years: 120 }));

export const isTargetDateInRange = (targetDate: string, today: string): boolean =>
  targetDate > today && targetDate <= isoDate(DateTime.fromISO(today).plus({ years: 5 }));

export const isMeasuredOnInRange = (recordedOn: string, today: string): boolean =>
  recordedOn <= today && recordedOn >= isoDate(DateTime.fromISO(today).minus({ years: 10 }));

const isBetween = (instant: string, back: DurationLike, ahead: DurationLike): boolean => {
  const at = DateTime.fromISO(instant);
  const now = DateTime.utc();
  return at >= now.minus(back) && at <= now.plus(ahead);
};

export const isMeasuredAtInRange = (recordedAt: string): boolean =>
  isBetween(recordedAt, { years: 10 }, { minutes: 5 });

export const isAtMostTenYearsAgo = (instant: string): boolean =>
  DateTime.fromISO(instant) >= DateTime.utc().minus({ years: 10 });

const forDatabase = (instant: string): string =>
  iso(DateTime.min(DateTime.fromISO(instant), DateTime.utc().plus({ days: 1 })).toUTC());

export const notAheadOfServer = (instant: string): SQL<string> =>
  sql<string>`least(${forDatabase(instant)}::timestamptz, now())`;

export const isSignedAtInRange = (signedAt: string): boolean =>
  isBetween(signedAt, { years: 1 }, { hours: 24 });
