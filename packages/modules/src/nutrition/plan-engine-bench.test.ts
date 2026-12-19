import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import { beforeAll, describe, expect, it } from 'vitest';
import { schema as s, seed, type Db } from '@gymos/db';
import { tenantManifestSchema, type TenantManifest } from '../tenancy';
import {
  APPROVED_CAPS_2026_12_09,
  formatBench,
  formatCaps,
  formatRealism,
  FULL_BENCH_GRID,
  mealVerdict,
  runPlanEngineBench,
  type BenchResult,
} from './plan-engine-bench';

const here = path.dirname(fileURLToPath(import.meta.url));
let db: Db;
let manifest: TenantManifest;
let today: BenchResult;
let approved: BenchResult;

beforeAll(async () => {
  const pglite = drizzle(new PGlite(), { schema: s });
  await migrate(pglite, { migrationsFolder: path.resolve(here, '../../../db/migrations') });
  db = pglite as unknown as Db;
  await seed(db, {});
  manifest = tenantManifestSchema.parse(
    JSON.parse(readFileSync(path.resolve(here, '../../../../infra/tenants/pilot.json'), 'utf8')),
  );
  today = await runPlanEngineBench(db, manifest, FULL_BENCH_GRID);
  approved = await runPlanEngineBench(db, manifest, FULL_BENCH_GRID, APPROVED_CAPS_2026_12_09);
  if (process.env.PLAN_ENGINE_BENCH === '1') {
    process.stdout.write(
      [
        '',
        '== Portion ceilings: the catalog today vs the table approved on 2026-12-09 ==',
        formatCaps(today, approved),
        '',
        '== Today (seed caps) ==',
        formatBench(today),
        formatRealism(today),
        '',
        '== Approved caps (in memory, no seed change) ==',
        formatBench(approved),
        formatRealism(approved),
        '',
      ].join('\n'),
    );
  }
}, 120_000);

/**
 * The plan engine on the seeded catalog: 135 generations (cut, maintain and bulk; no exclusions,
 * no egg or milk, no gluten or nuts; 3, 4 and 5 meals; 5 seeds), each option measured with the
 * publish check, under the seed's caps and again under the caps approved on 2026-12-09 (passed in
 * memory). Print every table with
 * `PLAN_ENGINE_BENCH=1 pnpm --filter @gymos/modules exec vitest run src/nutrition/plan-engine-bench.test.ts`.
 */
describe('plan engine on the seeded catalog (S06 part 8)', () => {
  it('generates every plan, keeps every day in band and puts most options in band', () => {
    const { total } = today;
    expect(total.generations).toBe(135);
    expect(total.failures).toBe(0);
    expect(total.daysInBand).toBe(total.days);
    expect(total.optionsInBand / total.options).toBeGreaterThanOrEqual(0.9);
    // Clients who eat eggs or dairy: every option in band.
    for (const [name, counts] of today.byProfile) {
      if (name.includes('no egg or milk')) continue;
      expect(counts.optionsInBand, name).toBe(counts.options);
    }
  });
});

describe('portion realism (meal-engine step 1: measure before the caps)', () => {
  it('reads the catalog: 6 of 33 foods carry a cap; the approved table names all 33', () => {
    // 40 rows: migration 0002 inserts 7 breakfast foods and the seed inserts them again.
    expect(today.catalog).toEqual({ foods: 33, capped: 6, rows: 40 });
    expect(APPROVED_CAPS_2026_12_09.size).toBe(33);
    for (const food of today.foods.values()) {
      expect(APPROVED_CAPS_2026_12_09.has(food.name), food.name).toBe(true);
    }
  });

  it('refuses a cap table that names a food the catalog does not have', async () => {
    await expect(
      runPlanEngineBench(db, manifest, FULL_BENCH_GRID, new Map([['Chiken breast', 1]])),
    ).rejects.toThrow(/Chiken breast/);
  });

  it("never measures a portion above the solver's ceiling (the bench's mirror of it holds)", () => {
    for (const result of [today, approved]) {
      for (const food of result.foods.values()) {
        expect(food.largestUnits, food.name).toBeLessThanOrEqual(food.ceilingUnits);
      }
    }
    // The approved table is what the approved run used.
    for (const food of approved.foods.values()) {
      if (food.group === 'beverage') continue;
      expect(food.ceilingUnits, food.name).toBe(APPROVED_CAPS_2026_12_09.get(food.name));
    }
  });

  it('is deterministic: a fresh database (new food ids) prints the same report', async () => {
    const pglite = drizzle(new PGlite(), { schema: s });
    await migrate(pglite, { migrationsFolder: path.resolve(here, '../../../db/migrations') });
    const freshDb = pglite as unknown as Db;
    await seed(freshDb, {});
    const [freshToday, freshApproved] = [
      await runPlanEngineBench(freshDb, manifest, FULL_BENCH_GRID),
      await runPlanEngineBench(freshDb, manifest, FULL_BENCH_GRID, APPROVED_CAPS_2026_12_09),
    ];
    expect(formatRealism(freshApproved)).toBe(formatRealism(approved));
    expect(formatCaps(freshToday, freshApproved)).toBe(formatCaps(today, approved));
  }, 120_000);

  it('refuses a cap the solver cannot hold: off the 0.5 step, or outside 0.5 to 8', async () => {
    for (const bad of [1.25, 0, 0.25, 8.5, -1, Number.NaN]) {
      await expect(
        runPlanEngineBench(db, manifest, FULL_BENCH_GRID, new Map([['Banana', bad]])),
      ).rejects.toThrow(/Banana.*cap/);
    }
  });

  it("pins today's portions", () => {
    expect(PINS(today)).toMatchInlineSnapshot(`
      {
        "chicken": 240,
        "daysInBand": "270/270",
        "failures": 0,
        "failuresBy": {},
        "itemsAtCeiling": "989/4414",
        "mealsNotPassing": [
          "cut, no egg or milk | 5 meals | 1 snack: no plate in band",
          "cut, no egg or milk | 5 meals | 3 snack: no plate in band",
          "maintain, no egg or milk | 4 meals | 2 snack: no plate in band",
          "bulk, no egg or milk | 5 meals | 1 snack: no plate in band",
          "bulk, no egg or milk | 5 meals | 3 snack: no plate in band",
        ],
        "optionsInBand": "1030/1080",
        "plateGramsMax": 1237.8,
        "platesTwoProteins": "0/1080",
        "qeema": 150,
      }
    `);
  });

  it('pins the portions and reach under the approved caps', () => {
    expect(PINS(approved)).toMatchInlineSnapshot(`
      {
        "chicken": 180,
        "daysInBand": "270/270",
        "failures": 0,
        "failuresBy": {},
        "itemsAtCeiling": "1597/4549",
        "mealsNotPassing": [
          "cut | 3 meals | 1 lunch: no plate in band",
          "cut, no egg or milk | 3 meals | 1 lunch: no plate in band",
          "cut, no egg or milk | 5 meals | 1 snack: no plate in band",
          "cut, no egg or milk | 5 meals | 3 snack: no plate in band",
          "cut, no gluten or nuts | 3 meals | 1 lunch: can't reach P",
          "maintain, no egg or milk | 4 meals | 2 snack: no plate in band",
          "bulk | 3 meals | 1 lunch: no plate in band",
          "bulk, no egg or milk | 3 meals | 1 lunch: no plate in band",
          "bulk, no egg or milk | 5 meals | 1 snack: no plate in band",
          "bulk, no egg or milk | 5 meals | 3 snack: no plate in band",
          "bulk, no gluten or nuts | 3 meals | 0 breakfast: can't reach C",
          "bulk, no gluten or nuts | 3 meals | 1 lunch: no plate in band",
          "bulk, no gluten or nuts | 4 meals | 0 breakfast: no plate in band",
          "bulk, no gluten or nuts | 5 meals | 0 breakfast: no plate in band",
        ],
        "optionsInBand": "940/1080",
        "plateGramsMax": 1077.8,
        "platesTwoProteins": "0/1080",
        "qeema": 150,
      }
    `);
  });
});

/** The handful of numbers the next step's decision rests on. */
const PINS = (r: BenchResult) => ({
  failures: r.total.failures,
  failuresBy: r.total.failuresBy,
  optionsInBand: `${r.total.optionsInBand}/${r.total.options}`,
  daysInBand: `${r.total.daysInBand}/${r.total.days}`,
  itemsAtCeiling: `${r.realism.itemsAtCeiling}/${r.realism.items}`,
  platesTwoProteins: `${r.realism.platesTwoProteins}/${r.realism.plates}`,
  plateGramsMax: r.realism.plateGramsMax,
  mealsNotPassing: r.meals
    .filter((m) => mealVerdict(m) !== 'pass')
    .map(
      (m) => `${m.profile} | ${m.mealCount} meals | ${m.mealIndex} ${m.slot}: ${mealVerdict(m)}`,
    ),
  chicken: r.foods.get('Chicken breast (skinless, cooked)')?.largestGrams,
  qeema: r.foods.get('Beef qeema (lean, cooked)')?.largestGrams,
});
