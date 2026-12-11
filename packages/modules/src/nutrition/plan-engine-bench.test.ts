import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import { beforeAll, describe, expect, it } from 'vitest';
import { schema as s, seed, type Db } from '@gymos/db';
import { tenantManifestSchema, type TenantManifest } from '../tenancy';
import { formatBench, FULL_BENCH_GRID, runPlanEngineBench } from './plan-engine-bench';

const here = path.dirname(fileURLToPath(import.meta.url));
let db: Db;
let manifest: TenantManifest;

beforeAll(async () => {
  const pglite = drizzle(new PGlite(), { schema: s });
  await migrate(pglite, { migrationsFolder: path.resolve(here, '../../../db/migrations') });
  db = pglite as unknown as Db;
  await seed(db, {});
  manifest = tenantManifestSchema.parse(
    JSON.parse(readFileSync(path.resolve(here, '../../../../infra/tenants/pilot.json'), 'utf8')),
  );
});

/**
 * The plan engine on the seeded catalog: 135 generations (cut, maintain and bulk; no exclusions,
 * no egg or milk, no gluten or nuts; 3, 4 and 5 meals; 5 seeds), each option measured with the
 * publish check. Print the table with
 * `PLAN_ENGINE_BENCH=1 pnpm --filter @gymos/modules exec vitest run src/nutrition/plan-engine-bench.test.ts`.
 */
describe('plan engine on the seeded catalog (S06 part 8)', () => {
  it('generates every plan, keeps every day in band and puts most options in band', async () => {
    const result = await runPlanEngineBench(db, manifest, FULL_BENCH_GRID);
    if (process.env.PLAN_ENGINE_BENCH === '1') process.stdout.write(`\n${formatBench(result)}\n`);
    const { total } = result;
    expect(total.generations).toBe(135);
    expect(total.failures).toBe(0);
    expect(total.daysInBand).toBe(total.days);
    expect(total.optionsInBand / total.options).toBeGreaterThanOrEqual(0.9);
    // Clients who eat eggs or dairy: every option in band.
    for (const [name, counts] of result.byProfile) {
      if (name.includes('no egg or milk')) continue;
      expect(counts.optionsInBand, name).toBe(counts.options);
    }
  }, 120_000);
});
