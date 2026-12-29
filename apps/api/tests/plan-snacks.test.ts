import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import { beforeAll, describe, expect, it } from 'vitest';
import { TOKEN_TRANSPORT_BODY, TOKEN_TRANSPORT_HEADER } from '@gymos/core';
import { schema as s, seed, type Db, type SeedResult } from '@gymos/db';
import { hashPassword, resetPrincipalCache } from '@gymos/modules/identity';
import {
  resetManifestCache,
  resetRegistryCache,
  tenantManifestSchema,
} from '@gymos/modules/tenancy';
import { buildApp, type App } from '../src/app';
import { planWithItems, snackAddedResponse, snackRemovedResponse } from '../src/schemas';

const PASSWORD = randomUUID();
const manifest = tenantManifestSchema.parse(
  JSON.parse(
    readFileSync(path.resolve(import.meta.dirname, '../../../infra/tenants/pilot.json'), 'utf8'),
  ),
);

let app: App;
let db: Db;
let seeded: SeedResult;
let token = '';

beforeAll(async () => {
  resetManifestCache();
  resetRegistryCache();
  resetPrincipalCache();
  const pglite = drizzle(new PGlite(), { schema: s });
  await migrate(pglite, {
    migrationsFolder: path.resolve(import.meta.dirname, '../../../packages/db/migrations'),
  });
  db = pglite as unknown as Db;
  seeded = await seed(db, {
    coachPasswordHash: await hashPassword(PASSWORD),
    tenantManifest: manifest as unknown as Record<string, unknown>,
    tenantSlug: manifest.slug,
  });
  app = buildApp({ db, manifest, env: { JWT_ACCESS_SECRET: randomUUID(), AI_MODE: 'fallback' } });
  const res = await app.request('/v1/auth/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json', [TOKEN_TRANSPORT_HEADER]: TOKEN_TRANSPORT_BODY },
    body: JSON.stringify({ email: 'coach@pilot.local', password: PASSWORD }),
  });
  expect(res.status).toBe(200);
  token = ((await res.json()) as { accessToken: string }).accessToken;
}, 60_000);

const send = (method: 'POST' | 'PATCH', url: string, body: unknown, key?: string) =>
  app.request(url, {
    method,
    headers: {
      authorization: `Bearer ${token}`,
      'content-type': 'application/json',
      ...(key === undefined ? {} : { 'idempotency-key': key }),
    },
    body: JSON.stringify(body),
  });
const post = (url: string, body: unknown, key?: string) => send('POST', url, body, key);
const okJson = async (res: Response): Promise<unknown> => {
  expect(res.status, await res.clone().text()).toBe(200);
  return res.json();
};
const expectProblem = async (res: Response, status: number, problem: Record<string, unknown>) => {
  expect(res.status, await res.clone().text()).toBe(status);
  expect(await res.json()).toMatchObject(problem);
};

const newPlan = async (mealCount: 3 | 4 | 5, pregnant = false) => {
  const [client] = await db
    .insert(s.clients)
    .values({
      outletId: seeded.outletId,
      name: 'Snacks',
      sex: 'F',
      dob: '1990-01-01',
      heightCm: 165,
      activityLevel: 1.55,
      medicalFlags: { pregnant },
    })
    .returning();
  if (!client) throw new Error('client insert failed');
  await db
    .insert(s.coachAssignments)
    .values({ coachId: seeded.coachId, clientId: client.id, outletId: seeded.outletId });
  await db.insert(s.clientGoals).values({
    clientId: client.id,
    outletId: seeded.outletId,
    preset: 'MAINTAIN',
    rate: 'STANDARD',
    startDate: '2026-10-01',
    startWeightKg: 65,
    expectedWeeklyDeltaKg: 0,
  });
  const res = await post(`/v1/clients/${client.id}/meal-plans/generate`, {
    mealCount,
    override: { reason: 'Cleared by a doctor' },
  });
  return planWithItems.parse(await okJson(res));
};
type Plan = Awaited<ReturnType<typeof newPlan>>;
const shownOf = (plan: Pick<Plan, 'items'>) =>
  plan.items.map(({ id, foodId, portionGrams }) => ({ id, foodId, portionGrams }));

describe('POST /v1/meal-plans/{id}/snacks and /snacks/remove', () => {
  it('answers the plan, where the new snack is, and the options it could not resize', async () => {
    const plan = await newPlan(3);
    const at = `/v1/meal-plans/${plan.plan.id}`;
    const body = { mealCount: 3, shown: shownOf(plan) };
    const key = randomUUID();
    const added = snackAddedResponse
      .strict()
      .parse(await okJson(await post(`${at}/snacks`, body, key)));
    expect(added.plan.mealCount).toBe(4);
    expect(added.snack.mealIndex).toBe(2);
    expect(await okJson(await post(`${at}/snacks`, body, key))).toEqual(added);

    const removed = snackRemovedResponse
      .strict()
      .parse(
        await okJson(
          await post(`${at}/snacks/remove`, { mealCount: 4, mealIndex: 2, shown: shownOf(added) }),
        ),
      );
    expect(removed.plan.mealCount).toBe(3);
  });

  it('asks for a reason of 5 to 500 characters when the client needs one', async () => {
    const plan = await newPlan(3, true);
    const url = `/v1/meal-plans/${plan.plan.id}/snacks`;
    const body = { mealCount: 3, shown: shownOf(plan) };
    await expectProblem(await post(url, body), 403, {
      code: 'BLOCKED_REQUIRES_OVERRIDE',
      detail: 'PREGNANCY',
    });
    for (const reason of ['four', 'x'.repeat(501)]) {
      expect((await post(url, { ...body, override: { reason } })).status).toBe(422);
    }
    await okJson(await post(url, { ...body, override: { reason: 'Seen by her doctor' } }));
  });

  it('says why a change is refused', async () => {
    const plan = await newPlan(5);
    const at = `/v1/meal-plans/${plan.plan.id}`;
    const shown = shownOf(plan);
    await expectProblem(await post(`${at}/snacks`, { mealCount: 5, shown }), 422, {
      code: 'SNACK_LIMIT',
    });
    await expectProblem(
      await post(`${at}/snacks/remove`, { mealCount: 5, mealIndex: 2, shown }),
      422,
      { code: 'SNACK_NOT_FOUND' },
    );
    await expectProblem(await post(`${at}/snacks`, { mealCount: 4, shown }), 409, {
      code: 'PLAN_CHANGED',
    });
    expect((await post(`${at}/snacks`, { mealCount: 5 })).status).toBe(422);
  });
});

describe('the reason for one new meal and one added option', () => {
  it.each([
    [
      'a new meal',
      (plan: Plan, reason?: string) =>
        post(`/v1/meal-plans/${plan.plan.id}/days/1/meals/0/regenerate`, {
          ...(reason === undefined ? {} : { override: { reason } }),
        }),
    ],
    [
      'an added option',
      (plan: Plan, reason?: string) =>
        send('PATCH', `/v1/meal-plans/${plan.plan.id}`, {
          ops: [
            {
              op: 'add-option',
              mealIndex: 0,
              ...(reason === undefined ? {} : { override: { reason } }),
            },
          ],
        }),
    ],
  ])('is asked as for a snack: %s', async (_what, make) => {
    const plan = await newPlan(3, true);
    await expectProblem(await make(plan), 403, {
      code: 'BLOCKED_REQUIRES_OVERRIDE',
      detail: 'PREGNANCY',
    });
    for (const reason of ['four', 'x'.repeat(501)]) {
      expect((await make(plan, reason)).status).toBe(422);
    }
    await okJson(await make(plan, 'Seen by her doctor'));
  });
});
