import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import { DateTime } from 'luxon';
import { beforeAll, describe, expect, it } from 'vitest';
import { type Action } from '@gymos/core/rbac';
import { schema as s, seed, type Db, type SeedResult } from '@gymos/db';
import { resolvePrincipal } from '../identity';
import { putProfile, writeDietaryProfileTx } from '../nutrition/dietary';
import { resolveClientScope, type ClientScopeChoice } from './client-scope';
import { getProgressSeries } from './progress';
import { getTodayQueue, orderTodayGroups, type TodayItem, type TodayQueue } from './today';

const migrationsFolder = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../../../db/migrations',
);

// 20:30 UTC on the 26th is 01:30 on the 27th in the seeded outlet's zone (Asia/Karachi, +05:00).
const NOW = DateTime.fromISO('2026-11-26T20:30:00Z');
const TARGETS = { kcal: 2000, proteinG: 150, fatG: 65, carbsG: 180, fiberG: 28 };

let db: Db;
let seeded: SeedResult;
let queue: TodayQueue;
const ids: Record<string, string> = {};

type Fixture = {
  name: string;
  coachId?: string;
  outletId?: string;
  status?: 'active' | 'archived';
  unassigned?: boolean;
  dueOn?: string;
  reasons?: { code: string; weight: number; since: string }[];
  weights?: { kg: number; at: string }[];
  plans?: { version: number; status: 'DRAFT' | 'PUBLISHED' | 'NEEDS_REVIEW' | 'SUPERSEDED' }[];
};

const addClient = async (f: Fixture): Promise<string> => {
  const outletId = f.outletId ?? seeded.outletId;
  const coachId = f.coachId ?? seeded.coachId;
  const [client] = await db
    .insert(s.clients)
    .values({ outletId, name: f.name, sex: 'F', status: f.status ?? 'active' })
    .returning();
  if (!client) throw new Error('client insert failed');
  await db.insert(s.coachAssignments).values({
    coachId,
    clientId: client.id,
    outletId,
    ...(f.unassigned === true ? { unassignedAt: '2026-11-01T00:00:00Z' } : {}),
  });
  if (f.dueOn !== undefined) {
    const [goal] = await db
      .insert(s.clientGoals)
      .values({
        clientId: client.id,
        outletId,
        preset: 'LOSE',
        rate: 'STANDARD',
        startDate: '2026-09-01',
        startWeightKg: 80,
        expectedWeeklyDeltaKg: -0.5,
      })
      .returning();
    if (!goal) throw new Error('goal insert failed');
    await db.insert(s.checkIns).values({
      clientId: client.id,
      outletId,
      goalId: goal.id,
      scheduledFor: f.dueOn,
      status: 'DUE',
    });
  }
  if (f.reasons !== undefined) {
    await db.insert(s.clientAttention).values({
      clientId: client.id,
      score: f.reasons[0]?.weight ?? 0,
      reasons: f.reasons,
      computedAt: '2026-11-26T00:00:00Z',
    });
  }
  for (const w of f.weights ?? []) {
    await db.insert(s.vitals).values({
      clientId: client.id,
      outletId,
      recordedAt: w.at,
      recordedBy: seeded.coachUserId,
      weightKg: w.kg,
    });
  }
  for (const p of f.plans ?? []) {
    await db.insert(s.mealPlans).values({
      clientId: client.id,
      coachId,
      outletId,
      version: p.version,
      status: p.status,
      targets: TARGETS,
    });
  }
  ids[f.name] = client.id;
  return client.id;
};

const names = (items: { clientName: string | null }[]) => items.map((i) => i.clientName);

/** The queue as the API builds it: the user's principal, its resolved scope, a fixed clock. */
const queueFor = async (userId: string, choice?: ClientScopeChoice, orgId?: string) => {
  const principal = await resolvePrincipal(db, userId);
  const scope = resolveClientScope({ ...principal, ...(orgId ? { orgId } : {}) }, choice);
  if (!scope.ok) throw new Error(scope.error.code);
  return getTodayQueue(db, {
    scope: scope.value,
    coachId: principal.coachId,
    orgId: principal.orgId,
    now: NOW,
  });
};

beforeAll(async () => {
  const pglite = drizzle(new PGlite(), { schema: s });
  await migrate(pglite, { migrationsFolder });
  db = pglite as unknown as Db;
  seeded = await seed(db);

  // The seed's demo check-in falls on "today" in UTC; pin it to the outlet's today.
  await db
    .update(s.checkIns)
    .set({ scheduledFor: '2026-11-27' })
    .where(eq(s.checkIns.clientId, seeded.demoClientId));

  await addClient({ name: 'Zara', dueOn: '2026-11-17', weights: [] });
  await addClient({
    name: 'Rana',
    dueOn: '2026-11-24',
    reasons: [{ code: 'RED_FLAG', weight: 100, since: '2026-11-20 09:00:00+00' }],
    weights: [
      { kg: 84.5, at: '2026-08-06T07:00:00Z' },
      { kg: 86, at: '2026-07-30T07:00:00Z' },
    ],
  });
  // The 26th is today in UTC but yesterday in Karachi.
  await addClient({ name: 'Ahmed', dueOn: '2026-11-26' });
  await addClient({ name: 'Later', dueOn: '2026-11-30' });
  await addClient({
    name: 'Bilal',
    plans: [
      { version: 1, status: 'NEEDS_REVIEW' },
      { version: 2, status: 'DRAFT' },
    ],
  });
  // A draft left behind by a newer published version is not waiting on anything.
  await addClient({
    name: 'Stale Draft',
    plans: [
      { version: 1, status: 'DRAFT' },
      { version: 2, status: 'PUBLISHED' },
    ],
  });
  // Only a v1 draft, while other clients have a v2: the latest-version check is per client.
  await addClient({ name: 'Lone Draft', plans: [{ version: 1, status: 'DRAFT' }] });
  await addClient({
    name: 'Off Track',
    reasons: [{ code: 'OFF_TRACK', weight: 60, since: '2026-11-20T09:00:00Z' }],
  });
  await addClient({ name: 'Archived', status: 'archived', dueOn: '2026-11-01' });
  await addClient({ name: 'Unassigned', unassigned: true, dueOn: '2026-11-01' });

  // Another coach in the same org, and a coach in another org, each with an overdue client.
  const coachB = await addCoach(seeded.orgId);
  coachBUserId = coachB.userId;
  await addClient({ name: 'Coach B client', coachId: coachB.coachId, dueOn: '2026-11-10' });
  const [otherOrg] = await db.insert(s.organizations).values({ name: 'Other Gym' }).returning();
  if (!otherOrg) throw new Error('org insert failed');
  const coachC = await addCoach(otherOrg.id);
  await addClient({
    name: 'Other org client',
    coachId: coachC.coachId,
    outletId: coachC.outletId,
    dueOn: '2026-11-10',
    reasons: [{ code: 'RED_FLAG', weight: 100, since: '2026-11-20T09:00:00Z' }],
  });

  queue = await queueFor(seeded.coachUserId);
}, 60_000);

let coachBUserId = '';

let coachSeq = 0;
const addCoach = async (orgId: string) => {
  coachSeq += 1;
  const [outlet] = await db
    .insert(s.outlets)
    .values({ orgId, name: `Branch ${coachSeq}`, timezone: 'Asia/Karachi' })
    .returning();
  const [user] = await db
    .insert(s.users)
    .values({ email: `coach${coachSeq}@other.local`, name: `Coach ${coachSeq}`, locale: 'en' })
    .returning();
  if (!outlet || !user) throw new Error('coach insert failed');
  await db
    .insert(s.memberships)
    .values({ userId: user.id, role: 'COACH', orgId, outletId: outlet.id });
  const [coach] = await db.insert(s.coaches).values({ userId: user.id }).returning();
  if (!coach) throw new Error('coach insert failed');
  return { coachId: coach.id, outletId: outlet.id, userId: user.id };
};

describe('getTodayQueue', () => {
  it('groups the queue in urgency order with counts from the same lists', () => {
    expect(Object.keys(queue.groups)).toEqual([
      'redFlags',
      'plansBlocked',
      'overdue',
      'dueToday',
      'drafts',
      'intakeDrafts',
    ]);
    expect(names(queue.groups.redFlags)).toEqual(['Rana']);
    expect(names(queue.groups.plansBlocked)).toEqual(['Bilal']);
    expect(names(queue.groups.overdue)).toEqual(['Zara', 'Rana', 'Ahmed']);
    expect(names(queue.groups.dueToday)).toEqual(['Adnan (Demo)']);
    expect(names(queue.groups.drafts)).toEqual(['Bilal', 'Lone Draft']);
    expect(queue.counts).toEqual({
      redFlags: 1,
      plansBlocked: 1,
      overdue: 3,
      dueToday: 1,
      drafts: 2,
      intakeDrafts: 0,
    });
  });

  it('carries each reason as data for the UI to phrase', async () => {
    const [due] = await db
      .select({ id: s.checkIns.id })
      .from(s.checkIns)
      .where(eq(s.checkIns.clientId, ids.Zara ?? ''));
    expect(queue.groups.overdue[0]).toEqual({
      clientId: ids.Zara,
      clientName: 'Zara',
      lastWeight: null,
      weights: [],
      notes: [],
      livePlan: null,
      reason: {
        kind: 'CHECKIN_OVERDUE',
        checkInId: due?.id,
        scheduledFor: '2026-11-17',
        daysOverdue: 10,
      },
      coach: { name: 'Pilot Coach', isViewer: true },
      detail: null,
    });
    expect(queue.groups.overdue.map((i) => i.reason)).toMatchObject([
      { daysOverdue: 10 },
      { daysOverdue: 3 },
      { daysOverdue: 1, scheduledFor: '2026-11-26' },
    ]);
    expect(queue.groups.dueToday[0]?.reason).toMatchObject({
      kind: 'CHECKIN_DUE',
      scheduledFor: '2026-11-27',
    });
    expect(queue.groups.redFlags[0]).toMatchObject({
      reason: { kind: 'RED_FLAG', since: '2026-11-20T09:00:00.000Z' },
      lastWeight: { kg: 84.5, at: '2026-08-06T07:00:00.000Z' },
    });
    expect(queue.groups.plansBlocked[0]?.reason).toMatchObject({
      kind: 'PLAN_NEEDS_REVIEW',
      planVersion: 1,
    });
    expect(queue.groups.drafts[0]?.reason).toMatchObject({
      kind: 'DRAFT_AWAITING_PUBLISH',
      planVersion: 2,
    });
  });

  it('gives the soonest upcoming check-in for the all-clear state, or null when none', () => {
    // 'Later' is due on the 30th; archived and unassigned clients' check-ins don't count.
    expect(queue.nextDueOn).toBe('2026-11-30');
  });

  it('leaves out future, archived and unassigned check-ins, stale drafts and off-track clients', () => {
    const everyone = Object.values(queue.groups).flatMap(names);
    for (const name of ['Later', 'Archived', 'Unassigned', 'Stale Draft', 'Off Track']) {
      expect(everyone).not.toContain(name);
    }
  });

  it("never shows another coach's clients, in this org or another", async () => {
    const everyone = Object.values(queue.groups).flatMap(names);
    expect(everyone).not.toContain('Coach B client');
    expect(everyone).not.toContain('Other org client');

    const coachB = await queueFor(coachBUserId);
    expect(names(coachB.groups.overdue)).toEqual(['Coach B client']);
    expect(coachB.nextDueOn).toBeNull();
    expect(coachB.counts).toEqual({
      redFlags: 0,
      plansBlocked: 0,
      overdue: 1,
      dueToday: 0,
      drafts: 0,
      intakeDrafts: 0,
    });
  });

  it("drops a coach's own client when the org does not match the principal's", async () => {
    const [otherOrg] = await db
      .select({ id: s.organizations.id })
      .from(s.organizations)
      .where(eq(s.organizations.name, 'Other Gym'));
    const crossTenant = await queueFor(seeded.coachUserId, 'mine', otherOrg?.id ?? '');
    expect(Object.values(crossTenant.groups).flat()).toEqual([]);
  });

  it('with all, the admin who coaches sees the whole org, and only that org', async () => {
    const all = Object.values((await queueFor(seeded.coachUserId, 'all')).groups).flatMap(names);
    expect(all).toContain('Coach B client');
    expect(all).toContain('Zara');
    expect(all).not.toContain('Other org client');
    expect(all).not.toContain('Archived');
  });
});

describe('orderTodayGroups', () => {
  // Rows that tie on everything a coach sees: one client with two DUE check-ins (one per goal)
  // and two blocked plans. Only the ids order them, so the pulse ETag can't flap with row order.
  const item = (reason: TodayItem['reason']): TodayItem => ({
    clientId: 'client-1',
    clientName: 'Twin Tariq',
    lastWeight: null,
    weights: [],
    notes: [],
    livePlan: null,
    reason,
    coach: null,
    detail: null,
  });
  const due = (checkInId: string) =>
    item({ kind: 'CHECKIN_OVERDUE', checkInId, scheduledFor: '2026-11-22', daysOverdue: 4 });
  const today = (checkInId: string) =>
    item({ kind: 'CHECKIN_DUE', checkInId, scheduledFor: '2026-11-26' });
  const blocked = (planId: string) => item({ kind: 'PLAN_NEEDS_REVIEW', planId, planVersion: 1 });
  const draft = (planId: string) =>
    item({
      kind: 'DRAFT_AWAITING_PUBLISH',
      planId,
      planVersion: 2,
      madeAt: '2026-11-20T09:00:00.000Z',
    });
  const groups = (flip: boolean) => {
    const pair = <T>(a: T, b: T) => (flip ? [b, a] : [a, b]);
    return {
      redFlags: [],
      plansBlocked: pair(blocked('plan-a'), blocked('plan-b')),
      overdue: pair(due('check-a'), due('check-b')),
      dueToday: pair(today('check-c'), today('check-d')),
      drafts: pair(draft('plan-c'), draft('plan-d')),
    };
  };

  it('gives one order for tied rows, whichever order the database returned them in', () => {
    const ordered = orderTodayGroups(groups(false));
    expect(orderTodayGroups(groups(true))).toEqual(ordered);
    expect(ordered.overdue.map((i) => i.reason)).toMatchObject([
      { checkInId: 'check-a' },
      { checkInId: 'check-b' },
    ]);
    expect(ordered.plansBlocked.map((i) => i.reason)).toMatchObject([
      { planId: 'plan-a' },
      { planId: 'plan-b' },
    ]);
  });
});

describe('last weight with a replaced reading', () => {
  it('skips a replaced vitals row', async () => {
    // The latest reading by time (80 kg) is replaced by an earlier-dated 79 kg row.
    const clientId = await addClient({ name: 'Today Replaced Weight', dueOn: '2026-11-26' });
    const reading = { clientId, outletId: seeded.outletId, recordedBy: seeded.coachUserId };
    const [replaced] = await db
      .insert(s.vitals)
      .values({ ...reading, recordedAt: '2026-11-25T07:00:00Z', weightKg: 80 })
      .returning();
    if (!replaced) throw new Error('vitals insert failed');
    await db.insert(s.vitals).values({
      ...reading,
      recordedAt: '2026-11-24T07:00:00Z',
      weightKg: 79,
      replacesId: replaced.id,
    });

    const { groups } = await queueFor(seeded.coachUserId);
    const item = groups.overdue.find((i) => i.clientId === clientId);
    expect(item?.lastWeight).toEqual({ kg: 79, at: '2026-11-24T07:00:00.000Z' });
  });
});

/** The queue with one grant taken from the user's roles, to test each field's access rule. */
const queueWithout = async (userId: string, denied: Action, choice?: ClientScopeChoice) => {
  const principal = await resolvePrincipal(db, userId);
  const resolved = resolveClientScope(principal, choice);
  if (!resolved.ok) throw new Error(resolved.error.code);
  const scope = resolved.value;
  const allows: typeof scope.allows = (action, client) =>
    action !== denied && scope.allows(action, client);
  return getTodayQueue(db, {
    scope: { ...scope, allows, includes: (c) => allows('client.list', c) && scope.includes(c) },
    coachId: principal.coachId,
    orgId: principal.orgId,
    now: NOW,
  });
};

const clientItems = (q: TodayQueue) => {
  const { intakeDrafts: _drafts, ...groups } = q.groups;
  return Object.values(groups).flat();
};

describe('F7.10: the coach, the reason detail, the week and recent activity', () => {
  let flaggedId = '';
  let blockedId = '';
  let flagCheckInId = '';
  let food = { id: '', name: '', allergen: '' };

  beforeAll(async () => {
    // A red flag whose latest REFER_REVIEW check-in names the flags.
    flaggedId = await addClient({
      name: 'Demo client 1',
      reasons: [{ code: 'RED_FLAG', weight: 100, since: '2026-11-16T10:00:00Z' }],
    });
    const [goal] = await db
      .insert(s.clientGoals)
      .values({
        clientId: flaggedId,
        outletId: seeded.outletId,
        preset: 'LOSE',
        rate: 'STANDARD',
        startDate: '2026-09-01',
        startWeightKg: 80,
        expectedWeeklyDeltaKg: -0.5,
      })
      .returning();
    if (!goal) throw new Error('goal insert failed');
    const done = (scheduledFor: string, flags: string[]) => ({
      clientId: flaggedId,
      outletId: seeded.outletId,
      goalId: goal.id,
      scheduledFor,
      status: 'COMPLETED' as const,
      completedAt: `${scheduledFor}T10:00:00Z`,
      engineOutput: { type: 'REFER_REVIEW', flags },
    });
    const [, latest] = await db
      .insert(s.checkIns)
      .values([done('2026-11-09', ['RHR_SPIKE']), done('2026-11-16', ['BP_CRISIS'])])
      .returning();
    flagCheckInId = latest?.id ?? '';

    // A blocked plan with a seeded food twice, against a severe allergy to its allergen.
    const [tagged] = (
      await db
        .select({ id: s.foods.id, name: s.foods.name, tags: s.foods.allergenTags })
        .from(s.foods)
    ).filter((f) => f.tags.length > 0);
    if (!tagged) throw new Error('no seeded food with an allergen tag');
    food = { id: tagged.id, name: tagged.name, allergen: tagged.tags[0] ?? '' };
    blockedId = await addClient({
      name: 'Demo client 2',
      plans: [{ version: 1, status: 'NEEDS_REVIEW' }],
    });
    const [plan] = await db
      .update(s.mealPlans)
      .set({ publishedAt: '2026-11-25T09:00:00Z' })
      .where(eq(s.mealPlans.clientId, blockedId))
      .returning();
    if (!plan) throw new Error('plan update failed');
    const meal = {
      planId: plan.id,
      mealIndex: 1,
      mealSlot: 'lunch' as const,
      mealName: 'Lunch',
      foodId: food.id,
      portionGrams: 100,
      macros: { kcal: 300, proteinG: 20, fatG: 10, carbsG: 30 },
    };
    await db.insert(s.mealPlanItems).values([
      { ...meal, day: 1 },
      { ...meal, day: 2 },
    ]);
    await writeDietaryProfileTx(
      db,
      { userId: seeded.coachUserId, outletId: seeded.outletId },
      blockedId,
      [{ type: 'ALLERGY_SEVERE', code: `allergen:${food.allergen}` }],
    );

    // Activity: one client added in the window and one before it; a publish before the window,
    // and one by coach B on the viewer's own client.
    await db
      .update(s.clients)
      .set({ createdAt: '2026-11-24T08:00:00Z' })
      .where(eq(s.clients.id, flaggedId));
    await db
      .update(s.clients)
      .set({ createdAt: '2026-11-01T08:00:00Z' })
      .where(eq(s.clients.id, blockedId));
    const [coachB] = await db
      .select({ id: s.coaches.id })
      .from(s.coaches)
      .where(eq(s.coaches.userId, coachBUserId));
    if (!coachB) throw new Error('coach B missing');
    const publish = (coachId: string, version: number, status: 'PUBLISHED' | 'SUPERSEDED') => ({
      clientId: flaggedId,
      outletId: seeded.outletId,
      targets: TARGETS,
      coachId,
      version,
      status,
    });
    await db.insert(s.mealPlans).values([
      { ...publish(seeded.coachId, 1, 'SUPERSEDED'), publishedAt: '2026-11-10T09:00:00Z' },
      { ...publish(coachB.id, 2, 'PUBLISHED'), publishedAt: '2026-11-26T12:00:00Z' },
    ]);
  });

  it("names each item's coach, and the viewer as the viewer", async () => {
    const all = clientItems(await queueFor(seeded.coachUserId, 'all'));
    const coachOf = (name: string) => all.find((i) => i.clientName === name)?.coach;
    expect(coachOf('Zara')).toEqual({ name: 'Pilot Coach', isViewer: true });
    expect(coachOf('Coach B client')).toEqual({ name: 'Coach 1', isViewer: false });
    expect(coachOf('Unassigned')).toBeNull();
  });

  it('gives no item, so no coach, to a role that may not list the client', async () => {
    expect(clientItems(await queueWithout(seeded.coachUserId, 'client.list', 'all'))).toEqual([]);
  });

  it('gives the flags of the latest check-in that raised the red flag', async () => {
    const { groups } = await queueFor(seeded.coachUserId);
    const detailOf = (id: string) => groups.redFlags.find((i) => i.clientId === id)?.detail;
    expect(detailOf(flaggedId)).toEqual({
      kind: 'RED_FLAG',
      checkInId: flagCheckInId,
      scheduledFor: '2026-11-16',
      flags: ['BP_CRISIS'],
      reading: null,
      moreFlags: 0,
    });
    // Rana's flag has no completed check-in behind it.
    expect(detailOf(ids.Rana ?? '')).toBeNull();
  });

  it('gives no red flag, so no detail, to a role that may not read check-ins', async () => {
    const { groups } = await queueWithout(seeded.coachUserId, 'checkin.read');
    expect(groups.redFlags).toEqual([]);
  });

  it('keeps the red flag but no detail with checkin.read and no vitals.read', async () => {
    // As for front desk (outlet) or an instructor (assigned): check-ins yes, vitals no.
    const { groups } = await queueWithout(seeded.coachUserId, 'vitals.read');
    const item = groups.redFlags.find((i) => i.clientId === flaggedId);
    expect(item?.reason).toEqual({ kind: 'RED_FLAG', since: '2026-11-16T10:00:00.000Z' });
    expect(item?.detail).toBeNull();
  });

  it("names the blocked plan's clashing foods once each", async () => {
    const { groups } = await queueFor(seeded.coachUserId);
    const detailOf = (id: string) => groups.plansBlocked.find((i) => i.clientId === id)?.detail;
    expect(detailOf(blockedId)).toEqual({
      kind: 'PLAN_NEEDS_REVIEW',
      conflicts: [{ foodName: food.name, allergen: food.allergen }],
      ruleConflicts: [],
    });
    expect(detailOf(ids.Bilal ?? '')).toEqual({
      kind: 'PLAN_NEEDS_REVIEW',
      conflicts: [],
      ruleConflicts: [],
    });
  });

  it('names the foods of a plan held for a food rule once each', async () => {
    const [meat] = (
      await db
        .select({ id: s.foods.id, name: s.foods.name, flags: s.foods.dietaryFlags })
        .from(s.foods)
        .orderBy(s.foods.name)
    ).filter((f) => f.flags.vegan !== true);
    if (!meat) throw new Error('no seeded food that is not vegan');
    const clientId = await addClient({
      name: 'Demo client 3',
      plans: [{ version: 1, status: 'PUBLISHED' }],
    });
    const [plan] = await db.select().from(s.mealPlans).where(eq(s.mealPlans.clientId, clientId));
    if (!plan) throw new Error('plan missing');
    const item = {
      planId: plan.id,
      mealIndex: 1,
      mealSlot: 'lunch' as const,
      mealName: 'Lunch',
      foodId: meat.id,
      portionGrams: 100,
      macros: { kcal: 300, proteinG: 20, fatG: 10, carbsG: 30 },
    };
    await db.insert(s.mealPlanItems).values([
      { ...item, day: 1 },
      { ...item, day: 2 },
    ]);
    const saved = await putProfile(
      db,
      { userId: seeded.coachUserId, outletId: seeded.outletId },
      clientId,
      [{ type: 'RELIGIOUS', code: 'religious:vegan' }],
    );
    expect(saved).toMatchObject({ ok: true, value: { planFlagged: true } });

    const { groups } = await queueFor(seeded.coachUserId);
    expect(groups.plansBlocked.find((i) => i.clientId === clientId)?.detail).toEqual({
      kind: 'PLAN_NEEDS_REVIEW',
      conflicts: [],
      ruleConflicts: [{ foodName: meat.name, rule: 'vegan' }],
    });
  });

  it('names a food that clashes with an allergy and a food rule once', async () => {
    const [egg] = await db
      .select({ id: s.foods.id, name: s.foods.name })
      .from(s.foods)
      .where(eq(s.foods.name, 'Egg (whole, boiled)'));
    if (!egg) throw new Error('no seeded egg');
    const clientId = await addClient({
      name: 'Demo client 4',
      plans: [{ version: 1, status: 'NEEDS_REVIEW' }],
    });
    const [plan] = await db.select().from(s.mealPlans).where(eq(s.mealPlans.clientId, clientId));
    if (!plan) throw new Error('plan missing');
    await db.insert(s.mealPlanItems).values({
      planId: plan.id,
      day: 1,
      mealIndex: 0,
      mealSlot: 'breakfast',
      mealName: 'Breakfast',
      foodId: egg.id,
      portionGrams: 100,
      macros: { kcal: 155, proteinG: 13, fatG: 11, carbsG: 1 },
    });
    await putProfile(db, { userId: seeded.coachUserId, outletId: seeded.outletId }, clientId, [
      { type: 'ALLERGY_SEVERE', code: 'allergen:egg' },
      { type: 'RELIGIOUS', code: 'religious:vegan' },
    ]);

    const { groups } = await queueFor(seeded.coachUserId);
    expect(groups.plansBlocked.find((i) => i.clientId === clientId)?.detail).toEqual({
      kind: 'PLAN_NEEDS_REVIEW',
      conflicts: [{ foodName: egg.name, allergen: 'egg' }],
      ruleConflicts: [],
    });
  });

  it('keeps the blocked plan but no detail without dietary.read', async () => {
    const { groups } = await queueWithout(seeded.coachUserId, 'dietary.read');
    const item = groups.plansBlocked.find((i) => i.clientId === blockedId);
    expect(item?.reason.kind).toBe('PLAN_NEEDS_REVIEW');
    expect(item?.detail).toBeNull();
  });

  it("counts this week's check-ins in the scope, Monday to Sunday in the outlet", async () => {
    // The 27th in Karachi: the week of 23 to 29 November. Rana, Ahmed and the demo client are due;
    // beforeAll pins all the demo client's check-ins, its 7 completed ones too, to the 27th.
    // Zara (the 17th) and Later (the 30th) fall outside the week.
    expect(queue.week).toEqual({ done: 7, total: 10, endsOn: '2026-11-29' });
    expect((await queueFor(coachBUserId)).week).toEqual({
      done: 0,
      total: 0,
      endsOn: '2026-11-29',
    });
  });

  it('gives no week to a role that may not read check-ins', async () => {
    expect((await queueWithout(seeded.coachUserId, 'checkin.read')).week).toBeNull();
  });

  it("lists the week's publishes and new clients, never another coach's under mine", async () => {
    const pilot = { name: 'Pilot Coach', isViewer: true };
    const mine = [
      {
        kind: 'PLAN_PUBLISHED',
        clientId: blockedId,
        clientName: 'Demo client 2',
        planVersion: 1,
        at: '2026-11-25T09:00:00.000Z',
        coach: pilot,
      },
      {
        kind: 'CLIENT_ADDED',
        clientId: flaggedId,
        clientName: 'Demo client 1',
        at: '2026-11-24T08:00:00.000Z',
        coach: pilot,
      },
    ];
    expect((await queueFor(seeded.coachUserId)).activity).toEqual(mine);
    expect((await queueFor(seeded.coachUserId, 'all')).activity).toEqual([
      {
        kind: 'PLAN_PUBLISHED',
        clientId: flaggedId,
        clientName: 'Demo client 1',
        planVersion: 2,
        at: '2026-11-26T12:00:00.000Z',
        coach: { name: 'Coach 1', isViewer: false },
      },
      ...mine,
    ]);
  });

  it("shows coach B none of the viewer's activity, and no publishes without plan.read", async () => {
    expect((await queueFor(coachBUserId)).activity).toEqual([]);
    expect((await queueFor(coachBUserId, 'all')).activity).toEqual([]);
    expect(
      (await queueWithout(seeded.coachUserId, 'plan.read')).activity.map((a) => a.kind),
    ).toEqual(['CLIENT_ADDED']);
  });
});

describe('the data each card carries (Today 8.2)', () => {
  const clientIdsOf = (q: TodayQueue) => new Set(clientItems(q).map((i) => i.clientId));
  const NOTE_AT = (day: number) => `2026-11-${String(day).padStart(2, '0')}T09:00:00Z`;
  let cardId = '';
  let bpId = '';
  let rhrId = '';
  let draftOnlyId = '';

  /** A red-flag client with a goal and `checkIns`, each completed, weighed or not, with its vitals. */
  const flaggedClient = async (
    name: string,
    checkIns: {
      on: string;
      weightKg?: number;
      bp?: [number, number];
      restingHr?: number;
      flags?: string[];
    }[],
  ) => {
    const clientId = await addClient({
      name,
      reasons: [{ code: 'RED_FLAG', weight: 100, since: '2026-11-19T10:00:00Z' }],
    });
    const [goal] = await db
      .insert(s.clientGoals)
      .values({
        clientId,
        outletId: seeded.outletId,
        preset: 'LOSE',
        rate: 'STANDARD',
        startDate: '2026-09-01',
        startWeightKg: 90,
        expectedWeeklyDeltaKg: -0.5,
      })
      .returning();
    if (!goal) throw new Error('goal insert failed');
    for (const c of checkIns) {
      const [vitals] = await db
        .insert(s.vitals)
        .values({
          clientId,
          outletId: seeded.outletId,
          recordedAt: `${c.on}T07:00:00Z`,
          recordedBy: seeded.coachUserId,
          ...(c.weightKg === undefined ? {} : { weightKg: c.weightKg }),
          ...(c.bp === undefined ? {} : { bpSystolic: c.bp[0], bpDiastolic: c.bp[1] }),
          ...(c.restingHr === undefined ? {} : { restingHr: c.restingHr }),
        })
        .returning();
      await db.insert(s.checkIns).values({
        clientId,
        outletId: seeded.outletId,
        goalId: goal.id,
        scheduledFor: c.on,
        status: 'COMPLETED',
        completedAt: `${c.on}T10:00:00Z`,
        vitalsId: vitals?.id ?? null,
        engineOutput:
          c.flags === undefined ? { type: 'HOLD' } : { type: 'REFER_REVIEW', flags: c.flags },
      });
    }
    return clientId;
  };

  const card = async (userId = seeded.coachUserId, denied?: Action) => {
    const q = denied === undefined ? await queueFor(userId) : await queueWithout(userId, denied);
    const find = (id: string) => clientItems(q).find((i) => i.clientId === id);
    return { q, find };
  };

  beforeAll(async () => {
    // Weight falls 82 to 78.9 over the 7 days between two weighed check-ins, flagged for loss and
    // then heart rate. Ten more weigh-ins stand behind them, so only the newest eight can show.
    cardId = await flaggedClient('Card Data', [
      { on: '2026-11-02', weightKg: 82 },
      { on: '2026-11-09', weightKg: 78.9, restingHr: 99, flags: ['RAPID_LOSS', 'RHR_SPIKE'] },
    ]);
    for (let week = 0; week < 8; week += 1) {
      await db.insert(s.vitals).values({
        clientId: cardId,
        outletId: seeded.outletId,
        recordedAt: `2026-09-${String(7 + week).padStart(2, '0')}T07:00:00Z`,
        recordedBy: seeded.coachUserId,
        weightKg: 90 - week,
      });
    }
    // Four notes, the newest deleted; a published v1 and a draft v2 made on the 20th.
    const note = (body: string, day: number, deleted = false) => ({
      clientId: cardId,
      outletId: seeded.outletId,
      coachId: seeded.coachId,
      body,
      createdAt: NOTE_AT(day),
      ...(deleted ? { deletedAt: NOTE_AT(day + 1) } : {}),
    });
    await db
      .insert(s.coachNotes)
      .values([
        note('first', 1),
        { ...note('second', 9), writtenAt: NOTE_AT(2) },
        note('third', 3),
        note('fourth', 4),
        note('gone', 5, true),
      ]);
    await db.insert(s.mealPlans).values([
      {
        clientId: cardId,
        coachId: seeded.coachId,
        outletId: seeded.outletId,
        version: 1,
        status: 'PUBLISHED',
        publishedAt: '2026-10-08T09:00:00Z',
        targets: TARGETS,
      },
      {
        clientId: cardId,
        coachId: seeded.coachId,
        outletId: seeded.outletId,
        version: 2,
        status: 'DRAFT',
        createdAt: '2026-11-20T08:30:00Z',
        targets: TARGETS,
      },
    ]);
    bpId = await flaggedClient('Card BP', [
      { on: '2026-11-09', weightKg: 85, bp: [182, 121], flags: ['BP_CRISIS'] },
    ]);
    rhrId = await flaggedClient('Card RHR', [
      { on: '2026-11-09', weightKg: 85, restingHr: 112, flags: ['RHR_SPIKE'] },
    ]);
    draftOnlyId = await addClient({
      name: 'Card Draft Only',
      plans: [{ version: 1, status: 'DRAFT' }],
    });
  });

  it('carries the newest eight weigh-ins oldest first, ending on the last weight', async () => {
    const item = (await card()).find(cardId);
    expect(item?.weights).toHaveLength(8);
    expect(item?.weights.map((w) => w.at)).toEqual(
      [...(item?.weights ?? [])].map((w) => w.at).sort(),
    );
    expect(item?.weights.at(-1)).toEqual({ ...item?.lastWeight, recordedOn: '2026-11-09' });
    expect(item?.weights[0]).toEqual({
      kg: 88,
      at: '2026-09-09T07:00:00.000Z',
      recordedOn: '2026-09-09',
    });
  });

  it('carries the newest three notes, deleted ones left out, and only the client own', async () => {
    const { find } = await card();
    expect(find(cardId)?.notes.map((n) => n.body)).toEqual(['fourth', 'third', 'second']);
    expect(find(cardId)?.notes[0]).toMatchObject({ createdAt: '2026-11-04T09:00:00.000Z' });
    expect(find(cardId)?.notes[2]).toMatchObject({ createdAt: '2026-11-02T09:00:00.000Z' });
    expect(find(ids.Zara ?? '')?.notes).toEqual([]);
  });

  it('carries the live plan, null without one, and when a draft was made', async () => {
    const { find } = await card();
    expect(find(cardId)?.livePlan).toEqual({ version: 1, publishedAt: '2026-10-08T09:00:00.000Z' });
    expect(find(ids.Zara ?? '')?.livePlan).toBeNull();
    const draft = (await queueFor(seeded.coachUserId)).groups.drafts.find(
      (i) => i.clientId === cardId,
    );
    expect(draft?.reason).toMatchObject({
      kind: 'DRAFT_AWAITING_PUBLISH',
      planVersion: 2,
      madeAt: '2026-11-20T08:30:00.000Z',
    });
  });

  it('shows a lone v1 draft whatever versions other clients have (latest is per client)', async () => {
    const { groups } = await queueFor(seeded.coachUserId);
    expect(groups.drafts.map((i) => i.clientId)).toContain(draftOnlyId);
    expect(groups.drafts.map((i) => i.clientId)).toContain(cardId);
  });

  it("gives the flagged weight change and the days it covers, as the progress series' changeKg", async () => {
    const { groups } = await queueFor(seeded.coachUserId);
    const detail = groups.redFlags.find((i) => i.clientId === cardId)?.detail;
    expect(detail).toMatchObject({
      kind: 'RED_FLAG',
      flags: ['RAPID_LOSS', 'RHR_SPIKE'],
      reading: { flag: 'RAPID_LOSS', changeKg: -3.1, days: 7 },
      moreFlags: 1,
    });
    const series = await getProgressSeries(db, cardId, NOW);
    const event = series?.events.find((e) => e.kind === 'CHECK_IN' && e.date === '2026-11-09');
    expect(event).toMatchObject({ changeKg: -3.1 });
  });

  it('gives blood pressure or resting heart rate when that is the first flag', async () => {
    const { groups } = await queueFor(seeded.coachUserId);
    const detailOf = (id: string) => groups.redFlags.find((i) => i.clientId === id)?.detail;
    expect(detailOf(bpId)).toMatchObject({
      reading: { flag: 'BP_CRISIS', systolic: 182, diastolic: 121 },
      moreFlags: 0,
    });
    expect(detailOf(rhrId)).toMatchObject({
      reading: { flag: 'RHR_SPIKE', bpm: 112 },
      moreFlags: 0,
    });
  });

  it('leaves the reading null when the check-in holds no such figure', async () => {
    const { groups } = await queueFor(seeded.coachUserId);
    // Demo client 1's flagged check-in has no linked vitals.
    const detail = groups.redFlags.find(
      (i) => i.detail?.kind === 'RED_FLAG' && i.detail.reading === null,
    );
    expect(detail).toBeDefined();
  });

  it('gives no weights or flagged reading without vitals.read, the rest unchanged', async () => {
    const { q, find } = await card(seeded.coachUserId, 'vitals.read');
    const item = find(cardId);
    expect(item?.weights).toEqual([]);
    expect(item?.lastWeight).toBeNull();
    expect(item?.detail).toBeNull();
    expect(item?.notes).toHaveLength(3);
    expect(item?.livePlan).not.toBeNull();
    expect(JSON.stringify(q)).not.toContain('"changeKg"');
    expect(JSON.stringify(q)).not.toContain('"systolic"');
    expect(JSON.stringify(q)).not.toContain('"bpm"');
  });

  it('gives no notes without notes.read, the rest unchanged', async () => {
    const { q, find } = await card(seeded.coachUserId, 'notes.read');
    expect(find(cardId)?.notes).toEqual([]);
    expect(find(cardId)?.weights).toHaveLength(8);
    expect(JSON.stringify(q)).not.toContain('fourth');
  });

  it('gives no live plan without plan.read (and no draft cards at all)', async () => {
    const { q, find } = await card(seeded.coachUserId, 'plan.read');
    expect(find(cardId)?.livePlan).toBeNull();
    expect(q.groups.drafts).toEqual([]);
    expect(find(cardId)?.weights).toHaveLength(8);
  });

  it("never carries another coach's client history, or a client outside the queue", async () => {
    const coachB = await queueFor(coachBUserId);
    expect(clientIdsOf(coachB).has(cardId)).toBe(false);
    expect(JSON.stringify(coachB)).not.toContain('fourth');
  });
});
