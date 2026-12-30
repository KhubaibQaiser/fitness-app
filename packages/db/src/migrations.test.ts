import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import { describe, expect, it } from 'vitest';
import * as schema from './schema';
import { FOOD_SEED } from './seed-data/foods';

const migrationsFolder = './migrations';
const TOFU = 'Tofu (firm)';
const FOODS_BEFORE_TOFU = FOOD_SEED.filter(({ name }) => name !== TOFU);

type Journal = { entries: { idx: number; tag: string }[] };

/** A copy of the committed migrations that stops at `lastIdx`. */
const migrationsUpTo = (lastIdx: number): string => {
  const journal = JSON.parse(
    readFileSync(path.join(migrationsFolder, 'meta/_journal.json'), 'utf8'),
  ) as Journal;
  const entries = journal.entries.filter((e) => e.idx <= lastIdx);
  const dir = mkdtempSync(path.join(tmpdir(), 'gymos-migrations-'));
  mkdirSync(path.join(dir, 'meta'));
  writeFileSync(path.join(dir, 'meta/_journal.json'), JSON.stringify({ ...journal, entries }));
  for (const { tag } of entries) {
    copyFileSync(path.join(migrationsFolder, `${tag}.sql`), path.join(dir, `${tag}.sql`));
  }
  return dir;
};

const ORG = '00000000-0000-7000-8000-000000000001';
const OUTLET = '00000000-0000-7000-8000-000000000002';
const USER = '00000000-0000-7000-8000-000000000003';
const CLIENT = '00000000-0000-7000-8000-000000000004';
const V1 = '00000000-0000-7000-8000-000000000005';
const V2 = '00000000-0000-7000-8000-000000000006';

describe('migration 0020 (vitals.replaces_id)', () => {
  it('applies to a database that already holds vitals rows and leaves them as they were', async () => {
    const client = new PGlite();
    const pglite = drizzle(client);
    const upTo19 = migrationsUpTo(19);
    await migrate(pglite, { migrationsFolder: upTo19 });
    rmSync(upTo19, { recursive: true });
    await client.exec(`
      insert into organizations (id, name) values ('${ORG}', 'Org');
      insert into outlets (id, org_id, name, timezone) values ('${OUTLET}', '${ORG}', 'Outlet', 'UTC');
      insert into users (id, name) values ('${USER}', 'Coach');
      insert into clients (id, outlet_id, name, sex) values ('${CLIENT}', '${OUTLET}', 'Client', 'F');
      insert into vitals (id, client_id, outlet_id, recorded_at, recorded_by, weight_kg) values
        ('${V1}', '${CLIENT}', '${OUTLET}', '2026-11-01T12:00:00Z', '${USER}', 80),
        ('${V2}', '${CLIENT}', '${OUTLET}', '2026-11-08T12:00:00Z', '${USER}', 79.5);
    `);

    await migrate(pglite, { migrationsFolder });

    const { rows } = await client.query(
      'select id, weight_kg::float as kg, replaces_id from vitals order by recorded_at',
    );
    expect(rows).toEqual([
      { id: V1, kg: 80, replaces_id: null },
      { id: V2, kg: 79.5, replaces_id: null },
    ]);
    // The new column takes a replacement, once per row.
    const replace = (id: string) =>
      client.query(
        `insert into vitals (id, client_id, outlet_id, recorded_at, recorded_by, weight_kg, replaces_id)
         values ($1, $2, $3, '2026-11-08T12:00:00Z', $4, 79, $5)`,
        [id, CLIENT, OUTLET, USER, V2],
      );
    await replace('00000000-0000-7000-8000-000000000007');
    await expect(replace('00000000-0000-7000-8000-000000000008')).rejects.toMatchObject({
      code: '23505',
    });
  });

  it('applies to a fresh database', async () => {
    const client = new PGlite();
    await migrate(drizzle(client), { migrationsFolder });
    const { rows } = await client.query(
      `select column_name, is_nullable from information_schema.columns
       where table_name = 'vitals' and column_name = 'replaces_id'`,
    );
    expect(rows).toEqual([{ column_name: 'replaces_id', is_nullable: 'YES' }]);
  });
});

describe('migration 0021 (idempotency_keys claims)', () => {
  const OTHER_ORG = '00000000-0000-7000-8000-000000000009';
  const OTHER_USER = '00000000-0000-7000-8000-00000000000a';

  const migrated = async () => {
    const client = new PGlite();
    const pglite = drizzle(client);
    const upTo20 = migrationsUpTo(20);
    await migrate(pglite, { migrationsFolder: upTo20 });
    rmSync(upTo20, { recursive: true });
    await client.exec(`
      insert into idempotency_keys (key, request_hash, response_status, response_body, expires_at)
      values ('stored', 'hash', 201, '{"id":1}', '2026-12-24T00:00:00Z');
    `);
    await migrate(pglite, { migrationsFolder });
    return client;
  };
  const claim = (client: PGlite, org: string, user: string, key: string) =>
    client.query(
      `insert into idempotency_keys
         (org_id, user_id, key, request_hash, claim_id, claimed_until, expires_at)
       values ($1, $2, $3, 'hash', gen_random_uuid(), now() + interval '60 seconds',
               now() + interval '24 hours')`,
      [org, user, key],
    );

  it('keeps the stored answers as they were', async () => {
    const client = await migrated();
    const { rows } = await client.query(
      `select key, request_hash, response_status, response_body,
              org_id, user_id, claim_id, claimed_until, saved_at
       from idempotency_keys`,
    );
    expect(rows).toEqual([
      {
        key: 'stored',
        request_hash: 'hash',
        response_status: 201,
        response_body: { id: 1 },
        org_id: null,
        user_id: null,
        claim_id: null,
        claimed_until: null,
        saved_at: null,
      },
    ]);
  });

  it('takes a claim before there is an answer, once per organization, user and key', async () => {
    const client = await migrated();
    await claim(client, ORG, USER, 'k');
    await expect(claim(client, ORG, USER, 'k')).rejects.toMatchObject({ code: '23505' });
    await claim(client, ORG, OTHER_USER, 'k');
    await claim(client, OTHER_ORG, USER, 'k');
    const { rows } = await client.query(
      `select count(*)::int as claims from idempotency_keys
       where key = 'k' and response_status is null and saved_at is null`,
    );
    expect(rows).toEqual([{ claims: 3 }]);
  });

  it('still takes a row the way the running API stores one, and requires a key', async () => {
    const client = await migrated();
    const store = (key: string | null) =>
      client.query(
        `insert into idempotency_keys (key, request_hash, response_status, response_body, expires_at)
         values ($1, 'hash', 200, '{}', now() + interval '24 hours') on conflict do nothing`,
        [key],
      );
    await store('from the running API');
    await store('from the running API');
    const { rows } = await client.query(
      `select response_status from idempotency_keys where key = 'from the running API'`,
    );
    expect(rows).toEqual([{ response_status: 200 }]);
    await expect(store(null)).rejects.toMatchObject({ code: '23502' });
  });
});

describe('migration 0022 (food limits)', () => {
  const foodsAfter = async () => {
    const client = new PGlite();
    const pglite = drizzle(client, { schema });
    const upTo21 = migrationsUpTo(21);
    await migrate(pglite, { migrationsFolder: upTo21 });
    rmSync(upTo21, { recursive: true });
    await client.exec('delete from food_serving_units; delete from foods;');
    const add = async (
      food: Partial<typeof schema.foods.$inferInsert> & { name: string },
      units: { name: string; grams: number }[],
    ) => {
      const [row] = await pglite
        .insert(schema.foods)
        .values({
          source: 'curated',
          foodGroup: 'staple',
          dietaryFlags: { halalStatus: 'HALAL' },
          per100g: { kcal: 100, proteinG: 1, fatG: 1, carbsG: 1, fiberG: 1 },
          ...food,
        })
        .returning();
      if (!row) throw new Error('food insert failed');
      await pglite
        .insert(schema.foodServingUnits)
        .values(units.map((unit) => ({ foodId: row.id, ...unit })));
      return row.id;
    };
    const seeded = new Map<string, string>();
    for (const { name, servingUnits } of FOODS_BEFORE_TOFU) {
      seeded.set(name, await add({ name }, servingUnits));
    }
    const roti = [{ name: 'roti', grams: 40 }];
    const others = {
      'already set': await add({ name: 'Roti (whole wheat)', maxUnits: 6 }, roti),
      "a gym's own": await add({ name: 'Roti (whole wheat)', source: 'tenant' }, roti),
      'another name': await add({ name: 'roti (whole wheat)' }, roti),
      'another weight': await add({ name: 'Roti (whole wheat)' }, [{ name: 'roti', grams: 60 }]),
      'a second unit': await add({ name: 'Roti (whole wheat)' }, [
        ...roti,
        { name: 'half', grams: 20 },
      ]),
    };
    await migrate(pglite, { migrationsFolder });
    const rows = await pglite
      .select({ id: schema.foods.id, maxUnits: schema.foods.maxUnits })
      .from(schema.foods);
    return { seeded, others, mostOf: new Map(rows.map((r) => [r.id, r.maxUnits])) };
  };

  it('gives every food of the seed list the most the seed gives it, and leaves other foods alone', async () => {
    const { seeded, others, mostOf } = await foodsAfter();
    for (const { name, maxUnits } of FOODS_BEFORE_TOFU) {
      expect(maxUnits, name).toBeGreaterThan(0);
      expect(mostOf.get(seeded.get(name) ?? ''), name).toBe(maxUnits);
    }
    expect(
      Object.fromEntries(Object.entries(others).map(([what, id]) => [what, mostOf.get(id)])),
    ).toEqual({
      'already set': 6,
      "a gym's own": null,
      'another name': null,
      'another weight': null,
      'a second unit': null,
    });
  });

  it('covers the foods an older migration added', async () => {
    const client = new PGlite();
    const pglite = drizzle(client, { schema });
    await migrate(pglite, { migrationsFolder });
    const rows = await pglite
      .select({ name: schema.foods.name, maxUnits: schema.foods.maxUnits })
      .from(schema.foods);
    const mosts = new Map(FOOD_SEED.map((f) => [f.name, f.maxUnits]));
    expect(rows.length).toBeGreaterThan(0);
    for (const { name, maxUnits } of rows) expect(maxUnits, name).toBe(mosts.get(name));
  });
});

describe('migration 0023 (time limits)', () => {
  it('sets the three limits for the role that migrates, and nothing else', async () => {
    const client = new PGlite();
    await migrate(drizzle(client), { migrationsFolder });
    const { rows } = await client.query(
      'select rolname = current_user as own, rolconfig from pg_roles where rolconfig is not null',
    );
    expect(rows).toEqual([
      {
        own: true,
        rolconfig: [
          'lock_timeout=5s',
          'statement_timeout=20s',
          'idle_in_transaction_session_timeout=15s',
        ],
      },
    ]);
  });
});

describe('migration 0025 (meal_plans.meal_count)', () => {
  const PLAN = '00000000-0000-7000-8000-00000000000b';

  const migrated = async () => {
    const client = new PGlite();
    const pglite = drizzle(client);
    const upTo24 = migrationsUpTo(24);
    await migrate(pglite, { migrationsFolder: upTo24 });
    rmSync(upTo24, { recursive: true });
    await client.exec(`
      insert into organizations (id, name) values ('${ORG}', 'Org');
      insert into outlets (id, org_id, name, timezone) values ('${OUTLET}', '${ORG}', 'Outlet', 'UTC');
      insert into users (id, name) values ('${USER}', 'Coach');
      insert into coaches (id, user_id) values ('${USER}', '${USER}');
      insert into clients (id, outlet_id, name, sex) values ('${CLIENT}', '${OUTLET}', 'Client', 'F');
      insert into meal_plans (id, client_id, coach_id, outlet_id, version, status, targets) values
        ('${PLAN}', '${CLIENT}', '${USER}', '${OUTLET}', 1, 'DRAFT', '{"kcal":2000}');
    `);
    await migrate(pglite, { migrationsFolder });
    return client;
  };

  it('leaves the plans a database already holds without a count', async () => {
    const client = await migrated();
    const { rows } = await client.query('select id, version, meal_count from meal_plans');
    expect(rows).toEqual([{ id: PLAN, version: 1, meal_count: null }]);
  });

  it('takes 3, 4, 5 or nothing, and no other count', async () => {
    const client = await migrated();
    const set = (count: number | null) =>
      client.query('update meal_plans set meal_count = $1 returning meal_count', [count]);
    for (const count of [3, 4, 5, null]) {
      expect((await set(count)).rows).toEqual([{ meal_count: count }]);
    }
    for (const count of [0, 2, 6]) {
      await expect(set(count), String(count)).rejects.toMatchObject({ code: '23514' });
    }
  });
});

describe('migration 0026 (tofu and paneer)', () => {
  const upgraded = async (...sql: string[]) => {
    const client = new PGlite();
    const pglite = drizzle(client, { schema });
    const upTo25 = migrationsUpTo(25);
    await migrate(pglite, { migrationsFolder: upTo25 });
    rmSync(upTo25, { recursive: true });
    for (const statement of sql) await client.exec(statement);
    await migrate(pglite, { migrationsFolder });
    return { client, pglite };
  };
  const anOrg = `insert into organizations (id, name) values ('${ORG}', 'Org')`;
  const aFood = (id: string, source: string, name: string, group: string) =>
    `insert into foods (id, source, name, food_group, dietary_flags, per_100g)
     values ('${id}', '${source}', '${name}', '${group}', '{"halalStatus":"HALAL"}', '{"kcal":1}')`;
  const foodsNamed = async ({ pglite }: Awaited<ReturnType<typeof upgraded>>, name: string) => {
    const foods = await pglite.select().from(schema.foods).where(eq(schema.foods.name, name));
    const units = await pglite.select().from(schema.foodServingUnits);
    return foods.map(({ id, createdAt: _created, updatedAt: _updated, verified: _, ...food }) => ({
      ...food,
      servingUnits: units
        .filter((u) => u.foodId === id)
        .map(({ name: unit, grams }) => ({ name: unit, grams })),
    }));
  };

  it('adds the same tofu as the seed to a database in use, once', async () => {
    const db = await upgraded(anOrg);
    const again = readFileSync(path.join(migrationsFolder, '0026_tofu_and_paneer.sql'), 'utf8');
    await db.client.exec(`begin; ${again}; commit;`);
    const seeded = FOOD_SEED.find(({ name }) => name === TOFU);
    expect(await foodsNamed(db, TOFU)).toEqual([
      { ...seeded, source: 'curated', externalId: null, nameUr: null },
    ]);
  });

  it('leaves tofu to the seed on a new database', async () => {
    expect(await foodsNamed(await upgraded(), TOFU)).toEqual([]);
  });

  it("makes the curated paneer a protein, and leaves a gym's own foods alone", async () => {
    const db = await upgraded(
      anOrg,
      aFood(V1, 'curated', 'Paneer', 'dairy'),
      aFood(V2, 'tenant', 'Paneer', 'dairy'),
      aFood(USER, 'tenant', TOFU, 'staple'),
    );
    const groups = async (name: string) =>
      (await foodsNamed(db, name)).map((f) => [f.source, f.foodGroup]).sort();
    expect(await groups('Paneer')).toEqual([
      ['curated', 'protein'],
      ['tenant', 'dairy'],
    ]);
    expect(await groups(TOFU)).toEqual([
      ['curated', 'protein'],
      ['tenant', 'staple'],
    ]);
  });
});
