import { and, asc, desc, eq, ilike, inArray, isNotNull, isNull } from 'drizzle-orm';
import { DateTime } from 'luxon';
import { z } from 'zod';
import { err, ok, type Result } from '@gymos/core';
import { type Action } from '@gymos/core/rbac';
import { schema as s, type Db } from '@gymos/db';
import { attentionStatus } from './attention';
import { type ClientScope } from './client-scope';
import { daysBetween, outletToday } from './outlet-day';

export const ROSTER_PAGE_SIZE = 50;
export const ROSTER_SORTS = [
  'status',
  'name',
  'lastCheckIn',
  'nextDue',
  'weight',
  'weightChange',
  'adherence',
] as const;
export type RosterSort = (typeof ROSTER_SORTS)[number];
export type RosterSortDir = 'asc' | 'desc';
/** The status filter chips; each has a count in `RosterPage.counts`. */
export const ROSTER_STATUS_FILTERS = ['attention', 'redFlag', 'overdue', 'new', 'onTrack'] as const;
export type RosterStatusFilter = (typeof ROSTER_STATUS_FILTERS)[number];
/** Plan statuses the roster shows; superseded and archived versions are never the current plan. */
export const ROSTER_PLAN_STATUSES = ['DRAFT', 'PUBLISHED', 'NEEDS_REVIEW'] as const;
export type RosterPlanStatus = (typeof ROSTER_PLAN_STATUSES)[number];

export type RosterStatus = {
  /** `attentionStatus`'s one reason code (RED_FLAG, CHECKIN_OVERDUE, …); null is on track. */
  code: string | null;
  needsAttention: boolean;
  /** Days since the earliest due check-in, in its outlet's calendar; null when none is overdue. */
  daysOverdue: number | null;
};

/** Each field the role may not read (its own grant, on top of `client.list`) is null. */
export type RosterRow = {
  id: string;
  name: string;
  /** goal.read */
  goalPreset: (typeof s.clientGoals.$inferSelect)['preset'] | null;
  /** checkin.read, like every field below it that comes from check-ins. */
  status: RosterStatus | null;
  /** Scheduled date (YYYY-MM-DD) of the latest completed check-in. */
  lastCheckInOn: string | null;
  /** That check-in's adherence rating, 1–5. */
  lastAdherence: number | null;
  /** Scheduled date (YYYY-MM-DD) of the earliest due check-in. */
  nextDueOn: string | null;
  /** vitals.read */
  weightKg: number | null;
  /** Latest weight minus the active goal's start weight, in kg (vitals.read and goal.read). */
  weightChangeKg: number | null;
  /** Latest plan version that is not superseded or archived (plan.read). */
  plan: { status: RosterPlanStatus; version: number } | null;
};

export type RosterCounts = Record<'all' | RosterStatusFilter, number>;

export type RosterPage = { items: RosterRow[]; nextCursor: string | null; counts: RosterCounts };

export type RosterQuery = {
  q?: string | undefined;
  sort: RosterSort;
  dir: RosterSortDir;
  status?: RosterStatusFilter | undefined;
  /** Opaque cursor from the previous page's `nextCursor`. */
  cursor?: string | undefined;
  /** A 0-based place in the sorted, filtered list: the answer is the page that holds it. */
  position?: number | undefined;
};

/** Status sorts by urgency rank, then the days overdue inside the overdue rank, then name. */
type SortValue = string | number | [number, number, string] | null;
type SortKey = { value: SortValue; id: string };

/** Most urgent first (ruling O200); none is last. Every code `attentionStatus` can return is here. */
const STATUS_ORDER: readonly string[] = [
  'RED_FLAG',
  'CHECKIN_OVERDUE',
  'OFF_TRACK',
  'CHECKIN_DUE',
  'NEW_CLIENT',
];

const statusRank = (status: RosterStatus): number => {
  if (status.code === null) return STATUS_ORDER.length;
  return STATUS_ORDER.indexOf(status.code);
};

/** Longest overdue first, inside the overdue rank only. */
const overdueOrder = (status: RosterStatus): number =>
  status.code === 'CHECKIN_OVERDUE' ? -(status.daysOverdue ?? 0) : 0;

const sortValue: Record<RosterSort, (row: RosterRow) => SortValue> = {
  status: (row) =>
    row.status === null ? null : [statusRank(row.status), overdueOrder(row.status), row.name],
  name: (row) => row.name,
  lastCheckIn: (row) => row.lastCheckInOn,
  nextDue: (row) => row.nextDueOn,
  weight: (row) => row.weightKg,
  weightChange: (row) => row.weightChangeKg,
  adherence: (row) => row.lastAdherence,
};

const nameCollator = new Intl.Collator('en', { sensitivity: 'base' });

const compareValues = (sort: RosterSort, a: NonNullable<SortValue>, b: NonNullable<SortValue>) => {
  if (typeof a === 'object' || typeof b === 'object') {
    if (typeof a !== 'object' || typeof b !== 'object') throw new Error('mixed roster sort values');
    return a[0] - b[0] || a[1] - b[1] || nameCollator.compare(a[2], b[2]);
  }
  if (sort === 'name') return nameCollator.compare(String(a), String(b));
  return a < b ? -1 : a > b ? 1 : 0;
};

/** Total order: the sort value (nulls last in both directions), then id ascending. */
const compareKeys =
  (sort: RosterSort, dir: RosterSortDir) =>
  (a: SortKey, b: SortKey): number => {
    if (a.value !== null && b.value !== null) {
      const byValue = compareValues(sort, a.value, b.value);
      if (byValue !== 0) return dir === 'asc' ? byValue : -byValue;
    } else if (a.value !== b.value) {
      return a.value === null ? 1 : -1;
    }
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  };

/** The sort, the direction and the last row's id: no sort value. */
const cursorSchema = z.tuple([z.enum(ROSTER_SORTS), z.enum(['asc', 'desc']), z.uuid()]);

const encodeCursor = (sort: RosterSort, dir: RosterSortDir, id: string): string =>
  Buffer.from(JSON.stringify([sort, dir, id])).toString('base64url');

const parseJson = (text: string): unknown => {
  try {
    return JSON.parse(text);
  } catch {
    // Not JSON: the schema check below rejects it as an invalid cursor.
    return undefined;
  }
};

/** The cursor's row id, or null when it is malformed or was issued for another sort. */
const decodeCursor = (raw: string, sort: RosterSort, dir: RosterSortDir): string | null => {
  const parsed = cursorSchema.safeParse(parseJson(Buffer.from(raw, 'base64url').toString('utf8')));
  if (!parsed.success) return null;
  const [cursorSort, cursorDir, id] = parsed.data;
  return cursorSort === sort && cursorDir === dir ? id : null;
};

const isRosterPlanStatus = (status: string): status is RosterPlanStatus =>
  (ROSTER_PLAN_STATUSES as readonly string[]).includes(status);

const toPlan = (status: string | null, version: number | null): RosterRow['plan'] => {
  if (status === null || version === null) return null;
  // The query filters other statuses out, so reaching this is a bug.
  if (!isRosterPlanStatus(status)) throw new Error(`roster query returned a ${status} plan`);
  return { status, version };
};

const escapeLike = (text: string): string => text.replace(/[\\%_]/g, '\\$&');

/** Check-in state the attention model also stores, but only refreshes nightly. */
const CHECK_IN_STATE: ReadonlySet<string> = new Set(['CHECKIN_OVERDUE', 'CHECKIN_DUE']);

/**
 * The row's status: `attentionStatus` over the stored reasons, with the check-in state taken live
 * from the earliest due check-in and the outlet's calendar day, as Today's overdue group does.
 */
const statusOf = (
  stored: readonly { code: string; weight: number }[],
  nextDueOn: string | null,
  today: string,
): RosterStatus => {
  // YYYY-MM-DD compares as text, so only overdue rows pay for a Luxon diff.
  const days =
    nextDueOn === null || nextDueOn > today
      ? null
      : nextDueOn === today
        ? 0
        : daysBetween(nextDueOn, today);
  const live =
    days === null
      ? []
      : // The nightly job's weights (maintenance/checkins-roll.ts, refreshAttention).
        [days > 0 ? { code: 'CHECKIN_OVERDUE', weight: 80 } : { code: 'CHECKIN_DUE', weight: 60 }];
  const { needsAttention, reason } = attentionStatus([
    ...stored.filter((r) => !CHECK_IN_STATE.has(r.code)),
    ...live,
  ]);
  const code = reason?.code ?? null;
  // The writers only store the codes in STATUS_ORDER, so another one is a bug, not a new client.
  if (code !== null && !STATUS_ORDER.includes(code)) {
    throw new Error(`unknown roster status code ${code}`);
  }
  return {
    code,
    needsAttention,
    daysOverdue: days !== null && days > 0 ? days : null,
  };
};

/** One client's roster status, by the row's own rule; null for a client the roster does not list. */
export const clientRosterStatus = async (
  db: Db,
  clientId: string,
  now: DateTime = DateTime.utc(),
): Promise<RosterStatus | null> => {
  const [row] = await db
    .select({
      timezone: s.outlets.timezone,
      reasons: s.clientAttention.reasons,
      nextDueOn: s.checkIns.scheduledFor,
    })
    .from(s.clients)
    .innerJoin(s.outlets, eq(s.outlets.id, s.clients.outletId))
    .leftJoin(s.clientAttention, eq(s.clientAttention.clientId, s.clients.id))
    .leftJoin(s.checkIns, and(eq(s.checkIns.clientId, s.clients.id), eq(s.checkIns.status, 'DUE')))
    .where(
      and(eq(s.clients.id, clientId), eq(s.clients.status, 'active'), isNull(s.clients.deletedAt)),
    )
    .orderBy(asc(s.checkIns.scheduledFor))
    .limit(1);
  if (row === undefined) return null;
  return statusOf(row.reasons ?? [], row.nextDueOn, outletToday(now)(row.timezone));
};

/** The Needs you chip (ruling O200): what needs the coach, and a check-in due today. */
const needsYou = (status: RosterStatus): boolean =>
  status.needsAttention || status.code === 'CHECKIN_DUE';

const matchesFilter: Record<RosterStatusFilter, (status: RosterStatus) => boolean> = {
  attention: needsYou,
  redFlag: (status) => status.code === 'RED_FLAG',
  overdue: (status) => status.code === 'CHECKIN_OVERDUE',
  new: (status) => status.code === 'NEW_CLIENT',
  onTrack: (status) => !needsYou(status) && status.code !== 'NEW_CLIENT',
};

/** Rows whose status the role may not read match no status filter. */
const inFilter = (row: RosterRow, filter: RosterStatusFilter): boolean =>
  row.status !== null && matchesFilter[filter](row.status);

/**
 * One page of the roster for `scope` (`resolveClientScope`, as Today uses). One query reads every
 * active client the scope bounds that matches the search; the scope's per-row rule keeps the
 * clients the principal may list, each field is kept only with its own grant, and the page
 * starts right after the cursor's row in the sort's total order, or is the page that holds
 * `query.position`. The cursor holds only the sort,
 * the direction and that row's id; a cursor whose row has left the list is INVALID_CURSOR.
 * Sorts, the status filter and the counts read the gated fields, so they never use a value the
 * role may not read: such a row sorts with the empty values and matches no status filter.
 */
export const listRoster = async (
  db: Db,
  opts: { scope: ClientScope; query: RosterQuery; now?: DateTime },
): Promise<Result<RosterPage, { code: 'INVALID_CURSOR' }>> => {
  const { scope, query } = opts;
  const after =
    query.cursor === undefined ? null : decodeCursor(query.cursor, query.sort, query.dir);
  if (query.cursor !== undefined && after === null) return err({ code: 'INVALID_CURSOR' });

  // Set-based, one pass per table over the clients in scope: faster than a lateral per client.
  const inScope = db.$with('in_scope').as(
    db
      .select({
        id: s.clients.id,
        name: s.clients.name,
        outletId: s.clients.outletId,
        orgId: s.outlets.orgId,
        userId: s.clients.userId,
        timezone: s.outlets.timezone,
      })
      .from(s.clients)
      .innerJoin(s.outlets, eq(s.outlets.id, s.clients.outletId))
      .where(
        and(
          scope.where,
          eq(s.clients.status, 'active'),
          isNull(s.clients.deletedAt),
          query.q ? ilike(s.clients.name, `%${escapeLike(query.q)}%`) : undefined,
        ),
      ),
  );
  const scopedIds = db.select({ id: inScope.id }).from(inScope);
  const lastCheckIn = db.$with('last_check_in').as(
    db
      .selectDistinctOn([s.checkIns.clientId], {
        clientId: s.checkIns.clientId,
        scheduledFor: s.checkIns.scheduledFor,
        adherenceRating: s.checkIns.adherenceRating,
      })
      .from(s.checkIns)
      .where(and(eq(s.checkIns.status, 'COMPLETED'), inArray(s.checkIns.clientId, scopedIds)))
      .orderBy(s.checkIns.clientId, desc(s.checkIns.scheduledFor), desc(s.checkIns.completedAt)),
  );
  const nextDue = db.$with('next_due').as(
    db
      .selectDistinctOn([s.checkIns.clientId], {
        clientId: s.checkIns.clientId,
        scheduledFor: s.checkIns.scheduledFor,
      })
      .from(s.checkIns)
      .where(and(eq(s.checkIns.status, 'DUE'), inArray(s.checkIns.clientId, scopedIds)))
      .orderBy(s.checkIns.clientId, asc(s.checkIns.scheduledFor)),
  );
  const latestWeight = db.$with('latest_weight').as(
    db
      .selectDistinctOn([s.vitals.clientId], {
        clientId: s.vitals.clientId,
        weightKg: s.vitals.weightKg,
      })
      .from(s.vitals)
      .where(
        and(
          isNotNull(s.vitals.weightKg),
          inArray(s.vitals.clientId, scopedIds),
          s.vitalsNotReplaced(s.vitals.id),
        ),
      )
      .orderBy(s.vitals.clientId, desc(s.vitals.recordedAt), desc(s.vitals.createdAt)),
  );
  const latestPlan = db.$with('latest_plan').as(
    db
      .selectDistinctOn([s.mealPlans.clientId], {
        clientId: s.mealPlans.clientId,
        status: s.mealPlans.status,
        version: s.mealPlans.version,
      })
      .from(s.mealPlans)
      .where(
        and(
          inArray(s.mealPlans.status, [...ROSTER_PLAN_STATUSES]),
          inArray(s.mealPlans.clientId, scopedIds),
        ),
      )
      .orderBy(s.mealPlans.clientId, desc(s.mealPlans.version)),
  );

  const rows = await db
    .with(inScope, lastCheckIn, nextDue, latestWeight, latestPlan)
    .select({
      id: inScope.id,
      name: inScope.name,
      outletId: inScope.outletId,
      orgId: inScope.orgId,
      userId: inScope.userId,
      timezone: inScope.timezone,
      reasons: s.clientAttention.reasons,
      goalPreset: s.clientGoals.preset,
      startWeightKg: s.clientGoals.startWeightKg,
      lastCheckInOn: lastCheckIn.scheduledFor,
      lastAdherence: lastCheckIn.adherenceRating,
      nextDueOn: nextDue.scheduledFor,
      weightKg: latestWeight.weightKg,
      planStatus: latestPlan.status,
      planVersion: latestPlan.version,
    })
    .from(inScope)
    .leftJoin(s.clientAttention, eq(s.clientAttention.clientId, inScope.id))
    .leftJoin(
      s.clientGoals,
      and(eq(s.clientGoals.clientId, inScope.id), eq(s.clientGoals.status, 'ACTIVE')),
    )
    .leftJoin(lastCheckIn, eq(lastCheckIn.clientId, inScope.id))
    .leftJoin(nextDue, eq(nextDue.clientId, inScope.id))
    .leftJoin(latestWeight, eq(latestWeight.clientId, inScope.id))
    .leftJoin(latestPlan, eq(latestPlan.clientId, inScope.id));

  const todayIn = outletToday(opts.now ?? DateTime.utc());
  const listed = rows.filter(scope.includes).map((row): RosterRow => {
    const may = (action: Action) => scope.allows(action, row);
    const checkIns = may('checkin.read');
    const vitals = may('vitals.read');
    const goals = may('goal.read');
    return {
      id: row.id,
      name: row.name,
      goalPreset: goals ? row.goalPreset : null,
      status: checkIns ? statusOf(row.reasons ?? [], row.nextDueOn, todayIn(row.timezone)) : null,
      lastCheckInOn: checkIns ? row.lastCheckInOn : null,
      lastAdherence: checkIns ? row.lastAdherence : null,
      nextDueOn: checkIns ? row.nextDueOn : null,
      weightKg: vitals ? row.weightKg : null,
      weightChangeKg:
        !vitals || !goals || row.weightKg === null || row.startWeightKg === null
          ? null
          : Math.round((row.weightKg - row.startWeightKg) * 100) / 100,
      plan: may('plan.read') ? toPlan(row.planStatus, row.planVersion) : null,
    };
  });

  // The chips count the scope and the search, whichever chip is active.
  const count = (filter: RosterStatusFilter) =>
    listed.filter((row) => inFilter(row, filter)).length;
  const counts: RosterCounts = {
    all: listed.length,
    attention: count('attention'),
    redFlag: count('redFlag'),
    overdue: count('overdue'),
    new: count('new'),
    onTrack: count('onTrack'),
  };

  const { status } = query;
  const keyOf = (row: RosterRow): SortKey => ({ value: sortValue[query.sort](row), id: row.id });
  const compare = compareKeys(query.sort, query.dir);
  // ponytail: sorts and cuts in memory, so every page reads the whole caseload (lets the status
  // rule sort and filter). Fine for hundreds of clients; thousands need SQL ordering and LIMIT.
  const sorted = (status === undefined ? listed : listed.filter((row) => inFilter(row, status)))
    .map((row) => ({ row, key: keyOf(row) }))
    .sort((a, b) => compare(a.key, b.key));

  // The page starts right after the cursor's row; if that row has left the list, the client reloads.
  const at = after === null ? -1 : sorted.findIndex(({ row }) => row.id === after);
  if (after !== null && at === -1) return err({ code: 'INVALID_CURSOR' });
  // A position answers the page that holds it, so a far jump need not walk every page before it.
  const start =
    query.position === undefined
      ? at + 1
      : Math.floor(query.position / ROSTER_PAGE_SIZE) * ROSTER_PAGE_SIZE;
  const rest = sorted.slice(start);
  const page = rest.slice(0, ROSTER_PAGE_SIZE);
  const last = page.at(-1);
  return ok({
    items: page.map(({ row }) => row),
    nextCursor:
      rest.length > ROSTER_PAGE_SIZE && last !== undefined
        ? encodeCursor(query.sort, query.dir, last.row.id)
        : null,
    counts,
  });
};
