import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import { beforeAll, describe, expect, it } from 'vitest';
import { schema as s, seed, type Db } from '@gymos/db';
import { tenantManifestSchema } from '../tenancy';
import { generatePlan, planDrift, publishPlan } from './plans';

const migrationsFolder = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../../../db/migrations',
);
const manifestPath = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../../../../infra/tenants/pilot.json',
);

let db: Db;
let seeded: Awaited<ReturnType<typeof seed>>;

beforeAll(async () => {
  const pglite = drizzle(new PGlite(), { schema: s });
  await migrate(pglite, { migrationsFolder });
  db = pglite as unknown as Db;
  seeded = await seed(db, {});
});

describe('publishPlan', () => {
  it('refuses a NEEDS_REVIEW plan with no items and leaves its status (B2)', async () => {
    const [plan] = await db
      .insert(s.mealPlans)
      .values({
        clientId: seeded.demoClientId,
        coachId: seeded.coachId,
        outletId: seeded.outletId,
        version: 1,
        status: 'NEEDS_REVIEW',
        targets: { kcal: 2000, proteinG: 150, fatG: 70, carbsG: 200, fiberG: 30 },
      })
      .returning();
    if (!plan) throw new Error('plan insert failed');

    const result = await publishPlan(
      db,
      { userId: seeded.coachUserId, coachId: seeded.coachId },
      plan.id,
      { reviewed: true, acknowledgeDrift: true },
      { kcalTolerancePct: 5, macroTolerancePct: 10 },
    );

    expect(result).toEqual({ ok: false, error: { code: 'PLAN_EMPTY' } });
    const [after] = await db
      .select({ status: s.mealPlans.status })
      .from(s.mealPlans)
      .where(eq(s.mealPlans.id, plan.id));
    expect(after?.status).toBe('NEEDS_REVIEW');
  });
});

describe('generatePlan weight', () => {
  const principal = () => ({
    userId: seeded.coachUserId,
    coachId: seeded.coachId,
    outletId: seeded.outletId,
  });

  /** An active client with an active goal; returns its id. */
  const newClient = async (name: string) => {
    const outletId = seeded.outletId;
    const [client] = await db
      .insert(s.clients)
      .values({ outletId, name, sex: 'M', dob: '1990-01-01', heightCm: 178, activityLevel: 1.55 })
      .returning();
    if (!client) throw new Error('client insert failed');
    await db.insert(s.clientGoals).values({
      clientId: client.id,
      outletId,
      preset: 'LOSE',
      rate: 'STANDARD',
      startDate: '2026-10-01',
      startWeightKg: 85,
      expectedWeeklyDeltaKg: -0.5,
    });
    return client.id;
  };

  /** Records a reading for the client; returns its id. */
  const weigh = async (clientId: string, kg: number, at: string, replacesId: string | null) => {
    const [row] = await db
      .insert(s.vitals)
      .values({
        clientId,
        outletId: seeded.outletId,
        recordedAt: at,
        recordedBy: seeded.coachUserId,
        weightKg: kg,
        replacesId,
      })
      .returning();
    if (!row) throw new Error('vitals insert failed');
    return row.id;
  };

  const targetsOf = async (clientId: string) => {
    const manifest = tenantManifestSchema.parse(JSON.parse(readFileSync(manifestPath, 'utf8')));
    const result = await generatePlan(db, principal(), manifest, clientId, {
      kind: 'INITIAL',
      ai: { mode: 'fallback', verbosity: 'terse' },
    });
    if (!result.ok) throw new Error(JSON.stringify(result.error));
    return result.value.plan.targets;
  };

  it('computes targets from a reading that nothing replaces', async () => {
    const plain = await newClient('Plan Weight Plain');
    await weigh(plain, 79, '2026-11-01T12:00:00Z', null);
    // The latest reading by time (100 kg) is replaced by an earlier-dated 79 kg row.
    const replaced = await newClient('Plan Weight Replaced');
    const latest = await weigh(replaced, 100, '2026-11-02T12:00:00Z', null);
    await weigh(replaced, 79, '2026-11-01T12:00:00Z', latest);
    expect(await targetsOf(replaced)).toEqual(await targetsOf(plain));
  });
});

describe('planDrift', () => {
  const targets = { kcal: 2000, proteinG: 150, fatG: 0, carbsG: 200, fiberG: 30 };
  const day = (n: number, macros: Partial<s.ItemMacros> = {}) => ({
    day: n,
    macros: { kcal: 2000, proteinG: 150, fatG: 55, carbsG: 200, ...macros },
  });

  it('bands on each targeted macro, skips an untargeted one, and fails a day with no items', () => {
    const drift = planDrift(
      targets,
      // Day 2 is on kcal but 20% over on protein; fat has no target, so its 55 g never counts.
      [day(1), day(2, { proteinG: 180 }), day(3), day(4), day(5), day(6), day(7, { kcal: 2090 })],
      { kcalTolerancePct: 5, macroTolerancePct: 10 },
    );
    expect(drift.days.map((d) => d.inBand)).toEqual([true, false, true, true, true, true, true]);
    expect(drift.daysInBand).toBe(6);

    const week = planDrift(targets, [day(1), day(1, { kcal: 0 })], {
      kcalTolerancePct: 5,
      macroTolerancePct: 10,
    });
    expect(week.days).toHaveLength(7);
    expect(week.days[0]).toMatchObject({ kcal: 2000, proteinG: 300, empty: false, inBand: false });
    expect(week.days.slice(1).every((d) => d.empty && !d.inBand)).toBe(true);
  });
});
