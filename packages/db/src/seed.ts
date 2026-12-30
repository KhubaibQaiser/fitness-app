import { DateTime } from 'luxon';
import {
  computeTargets,
  evaluateProgress,
  resolveWeeklyDeltaKg,
  type AdherenceRating,
  type GoalPreset,
  type GoalRate,
  type WeighIn,
} from '@gymos/core/nutrition';
import { type Db } from './client';
import * as s from './schema';
import { FOOD_SEED } from './seed-data/foods';
import { iso, isoDate, nowIso } from './time';

export type SeedResult = {
  orgId: string;
  outletId: string;
  coachUserId: string;
  coachId: string;
  demoClientId: string;
};

export type SeedOptions = {
  /** Pre-hashed password for the pilot coach (from `@gymos/modules/identity` `hashPassword`). */
  coachPasswordHash?: string | undefined;
  /** Optional tenant manifest JSON to register for the seeded org. */
  tenantManifest?: Record<string, unknown> | undefined;
  tenantSlug?: string | undefined;
  /** Extra demo clients beside the one demo client, for a full local roster. Default 0. */
  extraClients?: number | undefined;
};

export const parseExtraClients = (raw: string | undefined): number => {
  if (raw === undefined) return 0;
  const value = /^\d+$/.test(raw) ? Number(raw) : Number.NaN;
  if (!(value <= 5000)) {
    throw new Error(
      `extra clients must be a whole number from 0 to 5000, got ${JSON.stringify(raw)}`,
    );
  }
  return value;
};

const seedWeeklyDeltaKg = (
  tenantManifest: Record<string, unknown> | undefined,
  preset: GoalPreset,
  rate: GoalRate,
): number | undefined => {
  if (tenantManifest === undefined) return undefined;
  const nutrition = tenantManifest.nutrition;
  if (nutrition === null || typeof nutrition !== 'object' || Array.isArray(nutrition)) {
    return undefined;
  }
  const weekly = (nutrition as { weeklyDeltaKg?: unknown }).weeklyDeltaKg;
  if (weekly === null || typeof weekly !== 'object' || Array.isArray(weekly)) {
    return undefined;
  }
  return resolveWeeklyDeltaKg(weekly, preset, rate);
};

/**
 * Idempotent pilot seed: org, outlet (Asia/Karachi), pilot coach
 * (COACH + ORG_ADMIN), starter food set, and a demo client with 8 weeks
 * of realistic history so the app never opens empty.
 */
export const seed = async (db: Db, options: SeedOptions = {}): Promise<SeedResult> => {
  const extraClients = options.extraClients ?? 0;
  if (!Number.isInteger(extraClients) || extraClients < 0) {
    throw new Error(`extraClients must be a whole number of zero or more, got ${extraClients}`);
  }
  const existing = await db.select({ id: s.organizations.id }).from(s.organizations).limit(1);
  if (existing.length > 0) {
    throw new Error('database already seeded — refusing to double-seed');
  }

  const [org] = await db
    .insert(s.organizations)
    .values({ name: 'GymOS Pilot', joinCode: 'PILOT001' })
    .returning();
  if (!org) throw new Error('org insert failed');

  if (options.tenantManifest !== undefined) {
    await db.insert(s.tenantConfigs).values({
      orgId: org.id,
      slug: options.tenantSlug ?? 'pilot',
      manifest: options.tenantManifest,
    });
  }

  const [outlet] = await db
    .insert(s.outlets)
    .values({ orgId: org.id, name: 'Main Branch', timezone: 'Asia/Karachi' })
    .returning();
  if (!outlet) throw new Error('outlet insert failed');

  const [coachUser] = await db
    .insert(s.users)
    .values({
      email: 'coach@pilot.local',
      name: 'Pilot Coach',
      locale: 'en',
      emailVerifiedAt: nowIso(),
      ...(options.coachPasswordHash !== undefined
        ? { passwordHash: options.coachPasswordHash }
        : {}),
    })
    .returning();
  if (!coachUser) throw new Error('coach user insert failed');

  await db.insert(s.memberships).values([
    { userId: coachUser.id, role: 'COACH', orgId: org.id, outletId: outlet.id },
    { userId: coachUser.id, role: 'ORG_ADMIN', orgId: org.id },
  ]);

  const [coach] = await db.insert(s.coaches).values({ userId: coachUser.id }).returning();
  if (!coach) throw new Error('coach insert failed');

  // Foods + serving units
  for (const food of FOOD_SEED) {
    const [row] = await db
      .insert(s.foods)
      .values({
        source: 'curated',
        name: food.name,
        nameUr: food.nameUr ?? null,
        foodGroup: food.foodGroup,
        cuisineTags: food.cuisineTags,
        allergenTags: food.allergenTags,
        allowedSlots: food.allowedSlots,
        dietaryFlags: food.dietaryFlags,
        per100g: food.per100g,
        costTier: food.costTier,
        prepTimeMin: food.prepTimeMin,
        maxUnits: food.maxUnits ?? null,
        verified: false,
      })
      .returning();
    if (!row) throw new Error(`food insert failed: ${food.name}`);
    for (const unit of food.servingUnits) {
      await db.insert(s.foodServingUnits).values({ foodId: row.id, ...unit });
    }
  }

  // Demo client with 8 weeks of history
  const demoHeightCm = 175;
  const [demo] = await db
    .insert(s.clients)
    .values({
      outletId: outlet.id,
      name: 'Adnan (Demo)',
      sex: 'M',
      dob: '1994-03-14',
      heightCm: demoHeightCm,
      activityLevel: 1.55,
      status: 'active',
      intake: null,
    })
    .returning();
  if (!demo) throw new Error('demo client insert failed');

  await db.insert(s.coachAssignments).values({
    coachId: coach.id,
    clientId: demo.id,
    outletId: outlet.id,
    assignedBy: coachUser.id,
  });

  // Dietary profile v1: severe peanut allergy + halal.
  const [profile] = await db
    .insert(s.clientDietaryProfiles)
    .values({
      clientId: demo.id,
      outletId: outlet.id,
      version: 1,
      isActive: true,
      createdBy: coachUser.id,
    })
    .returning();
  if (!profile) throw new Error('dietary profile insert failed');
  await db.insert(s.dietaryRestrictions).values([
    { profileId: profile.id, type: 'ALLERGY_SEVERE', code: 'allergen:peanut' },
    { profileId: profile.id, type: 'RELIGIOUS', code: 'religious:halal' },
  ]);

  // Demo client uses Gentle lose. Named paces now clamp, so STANDARD would also
  // seed — keep CONSERVATIVE so the journey shows a moderate, realistic rate.
  const startWeight = 88;
  const weeklyDeltaKg = seedWeeklyDeltaKg(options.tenantManifest, 'LOSE', 'CONSERVATIVE');
  const computation = computeTargets(
    { sex: 'M', ageYears: 31, heightCm: demoHeightCm, weightKg: startWeight, activity: 1.55 },
    'LOSE',
    'CONSERVATIVE',
    weeklyDeltaKg !== undefined ? { weeklyDeltaKg } : undefined,
  );
  if (!computation.ok) throw new Error('seed target computation failed');
  const eightWeeksAgo = DateTime.utc().minus({ weeks: 8 });
  const [goal] = await db
    .insert(s.clientGoals)
    .values({
      clientId: demo.id,
      outletId: outlet.id,
      preset: 'LOSE',
      rate: 'CONSERVATIVE',
      startDate: isoDate(eightWeeksAgo),
      startWeightKg: startWeight,
      targetWeightKg: 80,
      expectedWeeklyDeltaKg: computation.value.expectedWeeklyDeltaKg,
      initialTargets: computation.value.targets,
      tdeeEstimate: computation.value.tdee,
      targetKcal: computation.value.targets.kcal,
      checkinWeekday: 1,
      status: 'ACTIVE',
    })
    .returning();
  if (!goal) throw new Error('goal insert failed');

  // Twice-weekly weigh-ins trending ≈ −0.45 kg/week with deterministic jitter.
  const weighDays = Array.from({ length: 16 }, (_, i) => i * 3.5);
  const weighIns: WeighIn[] = [];
  for (const [i, dayOffset] of weighDays.entries()) {
    const jitter = ((i * 7919) % 5) * 0.05 - 0.1; // deterministic, ±0.1..0.15 kg
    const weight = Number((startWeight - (dayOffset / 7) * 0.45 + jitter).toFixed(2));
    const at = eightWeeksAgo.plus({ days: dayOffset });
    await db.insert(s.vitals).values({
      clientId: demo.id,
      outletId: outlet.id,
      recordedAt: iso(at),
      recordedBy: coachUser.id,
      source: 'coach',
      weightKg: weight,
      ...(i % 4 === 0 ? { waistCm: Number((98 - dayOffset * 0.05).toFixed(1)) } : {}),
      ...(i % 8 === 0 ? { restingHr: 66, bpSystolic: 122, bpDiastolic: 80 } : {}),
    });
    weighIns.push({ t: at.toMillis(), weightKg: weight });
  }

  // Weekly check-ins: 7 completed, 1 due today. Each stores the adaptive engine's own verdict
  // for the history up to that week (the inputs completeCheckIn gives it: weigh-ins, the
  // adherence ratings, the goal's targets), so it is a full `Verdict`. No narrative: that
  // is Layer 3 (packages/ai), and the contract makes it optional.
  const adherenceRatings: AdherenceRating[] = [];
  for (let week = 1; week <= 7; week += 1) {
    const scheduled = eightWeeksAgo.plus({ weeks: week });
    const now = scheduled.toMillis();
    const adherenceRating = 3 + ((week * 7919) % 3);
    adherenceRatings.push({ t: now, rating: adherenceRating });
    const engineOutput = evaluateProgress({
      sex: 'M',
      weightKg: weighIns.findLast((w) => w.t <= now)?.weightKg ?? startWeight,
      heightCm: demoHeightCm,
      goal: {
        preset: 'LOSE',
        rate: 'CONSERVATIVE',
        expectedWeeklyDeltaKg: computation.value.expectedWeeklyDeltaKg,
      },
      currentTargets: computation.value.targets,
      tdeeEstimate: computation.value.tdee,
      weighIns,
      adherenceRatings,
      hasMedicalFlags: false,
      now,
    });
    await db.insert(s.checkIns).values({
      clientId: demo.id,
      outletId: outlet.id,
      goalId: goal.id,
      scheduledFor: isoDate(scheduled),
      completedAt: iso(scheduled.plus({ hours: 10 })),
      adherenceRating,
      status: 'COMPLETED',
      engineOutput,
    });
  }
  const today = isoDate(DateTime.utc());
  await db.insert(s.checkIns).values({
    clientId: demo.id,
    outletId: outlet.id,
    goalId: goal.id,
    scheduledFor: today,
    status: 'DUE',
  });

  await db.insert(s.clientAttention).values({
    clientId: demo.id,
    score: 60,
    reasons: [{ code: 'CHECKIN_DUE', weight: 60, since: nowIso() }],
    computedAt: nowIso(),
  });

  await seedExtraClients(db, extraClients, {
    outletId: outlet.id,
    coachId: coach.id,
    coachUserId: coachUser.id,
    timezone: outlet.timezone,
    weeklyDeltaKg,
  });

  return {
    orgId: org.id,
    outletId: outlet.id,
    coachUserId: coachUser.id,
    coachId: coach.id,
    demoClientId: demo.id,
  };
};

const FIRST_F = [
  'Ayesha',
  'Zainab',
  'Fatima',
  'Mariam',
  'Hira',
  'Sana',
  'Noor',
  'Amna',
  'Rabia',
  'Iqra',
  'Maham',
  'Sadia',
  'Hania',
];
const FIRST_M = [
  'Bilal',
  'Hamza',
  'Usman',
  'Ali',
  'Saad',
  'Omar',
  'Imran',
  'Danish',
  'Faisal',
  'Kamran',
  'Tariq',
  'Waleed',
  'Junaid',
];
const LAST = [
  'Khan',
  'Ahmed',
  'Malik',
  'Qureshi',
  'Siddiqui',
  'Butt',
  'Chaudhry',
  'Raza',
  'Sheikh',
  'Hashmi',
  'Mirza',
  'Javed',
  'Aslam',
  'Farooqi',
  'Abbasi',
  'Ansari',
  'Baig',
  'Gill',
  'Lodhi',
  'Zaidi',
];
const ACTIVITY = [1.2, 1.375, 1.55, 1.725] as const;

const pick = <T>(list: readonly T[], index: number): T => {
  const item = list[index % list.length];
  if (item === undefined) throw new Error('seed list is empty');
  return item;
};

// Postgres caps one statement at 65,535 parameters, so large inserts go in slices.
const inChunks = async <T>(rows: T[], insert: (slice: T[]) => Promise<unknown>): Promise<void> => {
  for (let at = 0; at < rows.length; at += 500) await insert(rows.slice(at, at + 500));
};

/**
 * Extra demo clients for a full local roster (`pnpm db:seed <count>`). Deterministic, so the same
 * count gives the same roster. Every tenth client is brand new (no goal, no weigh-ins); the rest
 * have a gentle weight-loss goal and weekly weigh-ins, every seventh of them stalled (off track)
 * and every fifth with no weigh-in for three weeks; a third have a check-in due today.
 */
const seedExtraClients = async (
  db: Db,
  count: number,
  ctx: {
    outletId: string;
    coachId: string;
    coachUserId: string;
    timezone: string;
    weeklyDeltaKg: number | undefined;
  },
): Promise<void> => {
  if (count === 0) return;
  const now = DateTime.utc();
  const profiles = Array.from({ length: count }, (_, i) => {
    const sex = i % 2 === 0 ? ('F' as const) : ('M' as const);
    const k = Math.floor(i / 2); // 13 first names x 20 last names: 260 distinct names per sex
    const birthYear = 1975 + ((i * 7) % 30);
    return {
      name: `${pick(sex === 'F' ? FIRST_F : FIRST_M, k)} ${pick(LAST, k)}`,
      sex,
      dob: `${birthYear}-${String(1 + (i % 12)).padStart(2, '0')}-${String(1 + (i % 28)).padStart(2, '0')}`,
      ageYears: now.year - birthYear,
      heightCm: sex === 'F' ? 152 + ((i * 3) % 18) : 165 + ((i * 3) % 22),
      activityLevel: pick(ACTIVITY, i),
    };
  });

  const clients: { id: string }[] = [];
  await inChunks(profiles, async (slice) => {
    clients.push(
      ...(await db
        .insert(s.clients)
        .values(
          slice.map(({ name, sex, dob, heightCm, activityLevel }) => ({
            outletId: ctx.outletId,
            name,
            sex,
            dob,
            heightCm,
            activityLevel,
            status: 'active' as const,
            intake: null,
          })),
        )
        .returning({ id: s.clients.id })),
    );
  });
  if (clients.length !== count) throw new Error('extra client insert failed');
  await inChunks(clients, (slice) =>
    db.insert(s.coachAssignments).values(
      slice.map((c) => ({
        coachId: ctx.coachId,
        clientId: c.id,
        outletId: ctx.outletId,
        assignedBy: ctx.coachUserId,
      })),
    ),
  );

  const goals: (typeof s.clientGoals.$inferInsert)[] = [];
  const vitals: (typeof s.vitals.$inferInsert)[] = [];
  const dueClientIds: string[] = [];
  // The roster takes a client's status from these reasons, as the app writes them itself.
  const reasons = new Map<string, { code: string; weight: number; since: string }[]>();
  const flag = (clientId: string, code: string, weight: number): void => {
    reasons.set(clientId, [...(reasons.get(clientId) ?? []), { code, weight, since: nowIso() }]);
  };
  for (const [i, profile] of profiles.entries()) {
    const clientId = clients[i]?.id;
    if (clientId === undefined) throw new Error('extra client insert failed');
    if (i % 10 === 9) {
      flag(clientId, 'NEW_CLIENT', 50); // brand new: no goal, no weigh-ins
      continue;
    }

    const startWeight = 60 + ((i * 13) % 45);
    const computation = computeTargets(
      {
        sex: profile.sex,
        ageYears: profile.ageYears,
        heightCm: profile.heightCm,
        weightKg: startWeight,
        activity: profile.activityLevel,
      },
      'LOSE',
      'CONSERVATIVE',
      ctx.weeklyDeltaKg !== undefined ? { weeklyDeltaKg: ctx.weeklyDeltaKg } : undefined,
    );
    if (!computation.ok) throw new Error(`seed target computation failed for extra client ${i}`);
    const weeks = 4 + ((i * 5) % 16);
    const start = now.minus({ weeks });
    goals.push({
      clientId,
      outletId: ctx.outletId,
      preset: 'LOSE',
      rate: 'CONSERVATIVE',
      startDate: isoDate(start),
      startWeightKg: startWeight,
      targetWeightKg: startWeight - 6,
      expectedWeeklyDeltaKg: computation.value.expectedWeeklyDeltaKg,
      initialTargets: computation.value.targets,
      tdeeEstimate: computation.value.tdee,
      targetKcal: computation.value.targets.kcal,
      checkinWeekday: 1,
      status: 'ACTIVE',
    });

    const weeklyLossKg = i % 7 === 3 ? 0 : 0.4; // every seventh is stalled
    const lastWeek = i % 5 === 4 ? weeks - 3 : weeks; // every fifth went quiet three weeks ago
    for (let week = 0; week <= lastWeek; week += 1) {
      const jitter = (((i + week) * 7919) % 5) * 0.05 - 0.1;
      vitals.push({
        clientId,
        outletId: ctx.outletId,
        recordedAt: iso(start.plus({ weeks: week })),
        recordedBy: ctx.coachUserId,
        source: 'coach',
        weightKg: Number((startWeight - week * weeklyLossKg + jitter).toFixed(2)),
      });
    }
    if (weeklyLossKg === 0) flag(clientId, 'OFF_TRACK', 60);
    if (i % 3 === 0) {
      dueClientIds.push(clientId);
      flag(clientId, 'CHECKIN_DUE', 60);
    }
  }

  const goalIds = new Map<string, string>();
  await inChunks(goals, async (slice) => {
    const rows = await db
      .insert(s.clientGoals)
      .values(slice)
      .returning({ id: s.clientGoals.id, clientId: s.clientGoals.clientId });
    for (const row of rows) goalIds.set(row.clientId, row.id);
  });
  await inChunks(vitals, (slice) => db.insert(s.vitals).values(slice));
  // "Today" is the outlet's own day, which is what the roster and Today compare against.
  const today = isoDate(now.setZone(ctx.timezone));
  await inChunks(dueClientIds, (slice) =>
    db.insert(s.checkIns).values(
      slice.map((clientId) => {
        const goalId = goalIds.get(clientId);
        if (goalId === undefined) throw new Error('extra client goal insert failed');
        return {
          clientId,
          outletId: ctx.outletId,
          goalId,
          scheduledFor: today,
          status: 'DUE' as const,
        };
      }),
    ),
  );
  await inChunks([...reasons], (slice) =>
    db.insert(s.clientAttention).values(
      slice.map(([clientId, list]) => ({
        clientId,
        score: Math.max(...list.map((reason) => reason.weight)),
        reasons: list,
        computedAt: nowIso(),
      })),
    ),
  );
};
