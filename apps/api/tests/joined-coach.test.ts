import { readFileSync } from 'node:fs';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { and, eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import { beforeAll, describe, expect, it } from 'vitest';
import { TOKEN_TRANSPORT_BODY, TOKEN_TRANSPORT_HEADER } from '@gymos/core';
import { schema as s, seed, type Db } from '@gymos/db';
import {
  createMemoryEmailSender,
  hashPassword,
  resetPrincipalCache,
} from '@gymos/modules/identity';
import {
  resetManifestCache,
  resetRegistryCache,
  tenantManifestSchema,
} from '@gymos/modules/tenancy';
import { buildApp, type App } from '../src/app';

const PASSWORD = 'joined-coach-test-password';
const CREATOR_CLIENT = 'Creator Only Client';
const PEER_CLIENT = 'Peer Only Client';
const SIGNATURE =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

const manifest = tenantManifestSchema.parse(
  JSON.parse(
    readFileSync(path.resolve(import.meta.dirname, '../../../infra/tenants/pilot.json'), 'utf8'),
  ),
);

let app: App;
let db: Db;
let mail: ReturnType<typeof createMemoryEmailSender>;
const token = { creator: '', joined: '', peer: '', desk: '' };
const own = { created: '', onboarded: '', planId: '', checkInId: '', goalId: '' };
const hidden = { creator: '', peer: '', draft: '', demo: '', demoName: '' };

const call = (bearer: string, method: string, url: string, body?: unknown) =>
  app.request(url, {
    method,
    headers: {
      ...(bearer === '' ? {} : { authorization: `Bearer ${bearer}` }),
      [TOKEN_TRANSPORT_HEADER]: TOKEN_TRANSPORT_BODY,
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });

const ok = async <T>(res: Response, status = 200): Promise<T> => {
  expect(res.status, await res.clone().text()).toBe(status);
  return (await res.json()) as T;
};

const login = async (email: string) =>
  (
    await ok<{ accessToken: string }>(
      await call('', 'POST', '/v1/auth/login', { email, password: PASSWORD }),
    )
  ).accessToken;

const joinWithCode = async (email: string, phone: string) => {
  await ok(
    await call('', 'POST', '/v1/auth/signup/coach/start', {
      name: email,
      email,
      phone,
      password: PASSWORD,
      joinCode: 'PILOT001',
    }),
  );
  const code = mail.sent.find((m) => m.to === email)?.code;
  return (
    await ok<{ accessToken: string }>(
      await call('', 'POST', '/v1/auth/signup/coach/confirm', { email, code }),
    )
  ).accessToken;
};

const createClient = async (bearer: string, name: string) =>
  (await ok<{ id: string }>(await call(bearer, 'POST', '/v1/clients', { name, sex: 'F' }))).id;

const onboardBody = (name: string, draftId?: string) => ({
  client: {
    name,
    sex: 'M',
    dob: '1990-01-01',
    heightCm: 178,
    activityLevel: 1.55,
    intake: { signaturePngBase64: SIGNATURE, signedAt: new Date().toISOString() },
  },
  vitals: { weightKg: 84 },
  goal: { preset: 'LOSE', rate: 'STANDARD', startWeightKg: 84, targetWeightKg: 78 },
  ...(draftId === undefined ? {} : { draftId }),
});

beforeAll(async () => {
  resetManifestCache();
  resetRegistryCache();
  resetPrincipalCache();
  const pglite = drizzle(new PGlite(), { schema: s });
  await migrate(pglite, {
    migrationsFolder: path.resolve(import.meta.dirname, '../../../packages/db/migrations'),
  });
  db = pglite as unknown as Db;
  const passwordHash = await hashPassword(PASSWORD);
  const seeded = await seed(db, {
    coachPasswordHash: passwordHash,
    tenantManifest: manifest as unknown as Record<string, unknown>,
    tenantSlug: manifest.slug,
  });
  mail = createMemoryEmailSender();
  app = buildApp({
    db,
    manifest,
    env: {
      JWT_ACCESS_SECRET: 'a-test-jwt-access-secret-that-is-long-enough',
      AI_MODE: 'fallback',
      OTP_PEPPER: 'test-otp-pepper-at-least-32-characters!!',
      NODE_ENV: 'test',
    },
    mail,
  });
  const [desk] = await db
    .insert(s.users)
    .values({ email: 'desk@pilot.local', name: 'Desk', passwordHash })
    .returning();
  if (!desk) throw new Error('user insert failed');
  await db.insert(s.memberships).values({
    userId: desk.id,
    role: 'FRONT_DESK',
    orgId: seeded.orgId,
    outletId: seeded.outletId,
  });

  token.creator = await login('coach@pilot.local');
  token.desk = await login('desk@pilot.local');
  token.joined = await joinWithCode('joined@example.com', '03001234567');
  token.peer = await joinWithCode('peer@example.com', '03001234568');

  hidden.demo = seeded.demoClientId;
  const [demo] = await db.select().from(s.clients).where(eq(s.clients.id, seeded.demoClientId));
  if (!demo) throw new Error('seeded client missing');
  hidden.demoName = demo.name;
  hidden.creator = (
    await ok<{ client: { id: string } }>(
      await call(token.creator, 'POST', '/v1/clients/onboard', onboardBody(CREATOR_CLIENT)),
    )
  ).client.id;
  hidden.draft = (
    await ok<{ id: string }>(
      await call(token.creator, 'POST', '/v1/intake-drafts', {
        step: 1,
        data: { client: { name: 'Creator Draft' } },
      }),
      201,
    )
  ).id;
});

const LISTS = [
  '/v1/clients',
  '/v1/roster',
  '/v1/roster?scope=all',
  '/v1/today',
  '/v1/today?scope=all',
  '/v1/check-ins',
  '/v1/intake-drafts',
  '/v1/notifications',
];

const expectNothingOfOthers = async () => {
  for (const url of LISTS) {
    const res = await call(token.joined, 'GET', url);
    expect(res.status, url).toBe(200);
    const raw = await res.text();
    for (const secret of [
      hidden.creator,
      hidden.demo,
      hidden.demoName,
      hidden.draft,
      CREATOR_CLIENT,
      'Creator Draft',
      ...(hidden.peer === '' ? [] : [hidden.peer, PEER_CLIENT]),
    ]) {
      expect(raw, url).not.toContain(secret);
    }
  }
};

describe('a coach who joined a gym with its code (O566)', () => {
  const removeSecondBreakfast = { ops: [{ op: 'remove-option', mealIndex: 0, option: 2 }] };

  it('starts with empty lists, though the gym has clients', async () => {
    await expectNothingOfOthers();
    expect(await ok(await call(token.joined, 'GET', '/v1/clients'))).toEqual({ items: [] });
    expect(await ok(await call(token.joined, 'GET', '/v1/check-ins'))).toEqual({ items: [] });
  });

  it('adds a client at the gym, assigned to them', async () => {
    own.created = await createClient(token.joined, 'Joined Created Client');
    const detail = await call(token.joined, 'GET', `/v1/clients/${own.created}`);
    expect(detail.status).toBe(200);
  });

  it('saves an intake draft, edits it and finishes it as a client', async () => {
    const draft = await ok<{ id: string }>(
      await call(token.joined, 'POST', '/v1/intake-drafts', {
        step: 1,
        data: { client: { name: 'Joined Onboarded' } },
      }),
      201,
    );
    const url = `/v1/intake-drafts/${draft.id}`;
    expect((await call(token.joined, 'GET', url)).status).toBe(200);
    expect(
      (
        await call(token.joined, 'PUT', url, {
          step: 2,
          data: { client: { name: 'Joined Onboarded' } },
        })
      ).status,
    ).toBe(200);
    expect(await (await call(token.joined, 'GET', '/v1/intake-drafts')).text()).toContain(draft.id);
    const onboarded = await ok<{ client: { id: string }; goal: { id: string } }>(
      await call(
        token.joined,
        'POST',
        '/v1/clients/onboard',
        onboardBody('Joined Onboarded', draft.id),
      ),
    );
    own.onboarded = onboarded.client.id;
    own.goalId = onboarded.goal.id;
    expect(own.onboarded).toBe(draft.id);
  });

  it('lists only their own clients, by name and by count', async () => {
    hidden.peer = (
      await ok<{ client: { id: string } }>(
        await call(token.peer, 'POST', '/v1/clients/onboard', onboardBody(PEER_CLIENT)),
      )
    ).client.id;
    await expectNothingOfOthers();
    const mine = [own.created, own.onboarded].sort();
    const clients = await ok<{ items: { id: string }[] }>(
      await call(token.joined, 'GET', '/v1/clients'),
    );
    expect(clients.items.map((c) => c.id).sort()).toEqual(mine);
    expect(clients.items[0]).not.toHaveProperty('outletId');
    expect(clients.items[0]).not.toHaveProperty('orgId');
    const byName = await ok<{ items: unknown[] }>(
      await call(token.joined, 'GET', '/v1/clients?q=Only'),
    );
    expect(byName.items).toEqual([]);
    const due = await ok<{ items: { clientId: string }[] }>(
      await call(token.joined, 'GET', '/v1/check-ins'),
    );
    expect(due.items.map((c) => c.clientId)).toEqual([own.onboarded]);
    expect(due.items[0]).not.toHaveProperty('orgId');
    for (const kind of ['today', 'pulse']) {
      const [all, only] = await Promise.all(
        ['all', 'mine'].map(async (scope) =>
          ok<{ counts: unknown }>(await call(token.joined, 'GET', `/v1/${kind}?scope=${scope}`)),
        ),
      );
      expect(all?.counts).toEqual(only?.counts);
    }
    const [all, only] = await Promise.all(
      ['all', 'mine'].map(async (scope) => {
        const { scope: _scope, ...page } = await ok<Record<string, unknown>>(
          await call(token.joined, 'GET', `/v1/roster?scope=${scope}`),
        );
        return page;
      }),
    );
    expect(all).toEqual(only);
  });

  it('reads the food list, alone and with a client of their own', async () => {
    const foods = await ok<{ items: unknown[] }>(await call(token.joined, 'GET', '/v1/foods'));
    expect(foods.items.length).toBeGreaterThan(0);
    const url = '/v1/foods?clientId=';
    expect((await call(token.joined, 'GET', `${url}${own.onboarded}`)).status).toBe(200);
    expect((await call(token.joined, 'GET', `${url}${hidden.creator}`)).status).toBe(404);
  });

  it('edits their client: details, notes, vitals, dietary rules, goal and check-in', async () => {
    const at = `/v1/clients/${own.onboarded}`;
    const steps: [string, string, unknown?][] = [
      ['PATCH', at, { heightCm: 179 }],
      ['GET', `${at}/credentials.pdf`],
      ['POST', `${at}/notes`, { body: 'Joined coach note' }],
      ['GET', `${at}/notes`],
      ['POST', `${at}/vitals`, { weightKg: 83.8 }],
      ['GET', `${at}/vitals`],
      ['POST', `${at}/dietary-profile/preview`, { restrictions: [] }],
      ['PUT', `${at}/dietary-profile`, { restrictions: [], version: 1 }],
      ['GET', `${at}/dietary-profile`],
      ['GET', `${at}/goals`],
      ['POST', `${at}/check-ins`, { vitals: { weightKg: 83.5 }, adherenceRating: 4 }],
      ['GET', `${at}/check-ins`],
      ['GET', `${at}/progress`],
    ];
    for (const [method, url, body] of steps) {
      const res = await call(token.joined, method, url, body);
      expect(res.status, `${method} ${url} ${await res.clone().text()}`).toBe(200);
    }
    const [checkIn] = await db
      .select({ id: s.checkIns.id })
      .from(s.checkIns)
      .where(and(eq(s.checkIns.clientId, own.onboarded), eq(s.checkIns.status, 'COMPLETED')));
    if (!checkIn) throw new Error('completed check-in missing');
    own.checkInId = checkIn.id;
    const checkInUrl = `/v1/check-ins/${own.checkInId}`;
    expect((await call(token.joined, 'GET', checkInUrl)).status).toBe(200);
    expect(
      (
        await call(token.joined, 'PATCH', checkInUrl, {
          vitals: { weightKg: 83.4 },
          adherenceRating: 5,
        })
      ).status,
    ).toBe(200);
    expect((await call(token.joined, 'POST', `${checkInUrl}/apply`)).status).toBe(422);
  });

  it('signs a client of their own whose intake is unsigned', async () => {
    const res = await call(token.joined, 'POST', `/v1/clients/${own.created}/signature`, {
      signaturePngBase64: SIGNATURE,
      signedAt: new Date().toISOString(),
    });
    expect(res.status, await res.clone().text()).toBe(200);
  });

  it('makes, changes, publishes and prints a plan', async () => {
    const { plan } = await ok<{ plan: { id: string } }>(
      await call(token.joined, 'POST', `/v1/clients/${own.onboarded}/meal-plans/generate`, {}),
    );
    own.planId = plan.id;
    const at = `/v1/meal-plans/${plan.id}`;
    const steps: [string, string, unknown?][] = [
      ['GET', at],
      ['GET', `${at}/drift`],
      ['GET', `${at}/diff`],
      ['POST', `${at}/check`, removeSecondBreakfast],
      ['PATCH', at, { ops: [{ op: 'set-title', title: 'Joined plan' }] }],
      ['POST', `${at}/publish`, { reviewed: true, acknowledgeDrift: true }],
      ['GET', `${at}/diet-plan.pdf`],
      ['GET', `/v1/clients/${own.onboarded}/meal-plans`],
    ];
    for (const [method, url, body] of steps) {
      const res = await call(token.joined, method, url, body);
      expect(res.status, `${method} ${url} ${await res.clone().text()}`).toBe(200);
    }
  });

  it('makes new meals in a draft and discards it', async () => {
    const generate = () =>
      call(token.joined, 'POST', `/v1/clients/${own.onboarded}/meal-plans/generate`, {});
    const draft = await ok<{ plan: { id: string; generationId: string } }>(await generate());
    const at = `/v1/meal-plans/${draft.plan.id}`;
    const meal = await call(token.joined, 'POST', `${at}/days/1/meals/0/regenerate`);
    expect([200, 422], await meal.clone().text()).toContain(meal.status);
    const stale = await call(token.joined, 'POST', `${at}/regenerate`, {
      generationId: crypto.randomUUID(),
    });
    expect(stale.status, await stale.clone().text()).toBe(409);
    const shown = (await ok<{ items: unknown[] }>(await call(token.joined, 'GET', at))).items;
    const added = await ok<{ items: unknown[] }>(
      await call(token.joined, 'POST', `${at}/snacks`, { mealCount: 4, shown }),
    );
    const snack = { mealCount: 5, mealIndex: 3, shown: added.items };
    expect((await call(token.peer, 'POST', `${at}/snacks/remove`, snack)).status).toBe(404);
    expect((await call(token.peer, 'POST', `${at}/snacks`, snack)).status).toBe(404);
    expect((await call(token.desk, 'POST', `${at}/snacks/remove`, snack)).status).toBe(404);
    expect((await call(token.desk, 'POST', `${at}/snacks`, snack)).status).toBe(404);
    expect((await call(token.joined, 'POST', `${at}/snacks/remove`, snack)).status).toBe(200);
    expect((await call(token.joined, 'DELETE', at)).status).toBe(204);
  });

  it('starts a new draft from their live plan', async () => {
    const url = `/v1/meal-plans/${own.planId}/draft`;
    expect((await call(token.peer, 'POST', url, {})).status).toBe(404);
    expect((await call(token.desk, 'POST', url, {})).status).toBe(404);
    const draft = await ok<{ plan: { id: string } }>(await call(token.joined, 'POST', url, {}));
    expect((await call(token.joined, 'DELETE', `/v1/meal-plans/${draft.plan.id}`)).status).toBe(
      204,
    );
  });

  it('gets and reads only their own notices', async () => {
    const [creator] = await db
      .select({ id: s.users.id })
      .from(s.users)
      .where(eq(s.users.email, 'coach@pilot.local'));
    if (!creator) throw new Error('creator missing');
    const [notice] = await db
      .insert(s.notifications)
      .values({
        recipientUserId: creator.id,
        type: 'RED_FLAG',
        payload: { clientId: hidden.creator, clientName: CREATOR_CLIENT },
      })
      .returning();
    if (!notice) throw new Error('notice insert failed');
    await expectNothingOfOthers();
    await call(token.joined, 'POST', `/v1/notifications/${notice.id}/read`);
    await call(token.joined, 'POST', '/v1/notifications/read-all');
    const [after] = await db
      .select({ readAt: s.notifications.readAt })
      .from(s.notifications)
      .where(eq(s.notifications.id, notice.id));
    expect(after?.readAt).toBeNull();
  });

  it("cannot read, save, discard or finish another coach's draft", async () => {
    const url = `/v1/intake-drafts/${hidden.draft}`;
    expect((await call(token.joined, 'GET', url)).status).toBe(404);
    expect((await call(token.joined, 'PUT', url, { step: 2, data: {} })).status).toBe(404);
    expect((await call(token.joined, 'DELETE', url)).status).toBe(404);
    const finish = await call(
      token.joined,
      'POST',
      '/v1/clients/onboard',
      onboardBody('Not Mine', hidden.draft),
    );
    expect(finish.status).toBe(409);
    expect((await call(token.creator, 'GET', url)).status).toBe(200);
  });

  it('keeps two joined coaches apart, both ways', async () => {
    for (const [bearer, clientId] of [
      [token.joined, hidden.peer],
      [token.peer, own.onboarded],
    ] as const) {
      expect((await call(bearer, 'GET', `/v1/clients/${clientId}`)).status).toBe(404);
    }
    expect((await call(token.peer, 'GET', `/v1/meal-plans/${own.planId}`)).status).toBe(404);
    expect(
      (await call(token.peer, 'POST', `/v1/meal-plans/${own.planId}/check`, removeSecondBreakfast))
        .status,
    ).toBe(404);
    expect((await call(token.peer, 'GET', `/v1/check-ins/${own.checkInId}`)).status).toBe(404);
    expect(
      (await call(token.peer, 'PATCH', `/v1/goals/${own.goalId}`, { status: 'ACHIEVED' })).status,
    ).toBe(404);
  });

  it("leaves the gym's creator every client of the gym", async () => {
    const all = await ok<{ items: { id: string }[] }>(
      await call(token.creator, 'GET', '/v1/clients'),
    );
    expect(all.items.map((c) => c.id)).toEqual(
      expect.arrayContaining([own.created, own.onboarded, hidden.creator, hidden.peer]),
    );
    const due = await (await call(token.creator, 'GET', '/v1/check-ins')).text();
    for (const id of [own.onboarded, hidden.creator, hidden.peer]) expect(due).toContain(id);
  });

  it('changes the goal of their own client', async () => {
    const at = `/v1/clients/${own.onboarded}`;
    const goal = { preset: 'LOSE', rate: 'STANDARD', startWeightKg: 84, targetWeightKg: 77 };
    await ok(await call(token.joined, 'PUT', `${at}/goal`, { activityLevel: 1.55, ...goal }));
    const created = await ok<{ goal?: { id: string }; id?: string }>(
      await call(token.joined, 'POST', `${at}/goals`, goal),
    );
    const goalId = created.goal?.id ?? created.id;
    await ok(await call(token.joined, 'PATCH', `/v1/goals/${goalId}`, { status: 'ACHIEVED' }));
  });

  it('shows front desk the clients without weight or goal', async () => {
    const { items } = await ok<{
      items: { id: string; latestWeightKg: number | null; goalPreset: string | null }[];
    }>(await call(token.desk, 'GET', '/v1/clients'));
    expect(items.map((c) => c.id)).toContain(own.onboarded);
    for (const item of items)
      expect(item).toMatchObject({ latestWeightKg: null, goalPreset: null });
  });

  it('gives front desk no way to add a client', async () => {
    for (const [url, body] of [
      ['/v1/clients', { name: 'Desk Client', sex: 'F' }],
      ['/v1/clients/onboard', onboardBody('Desk Client')],
      ['/v1/intake-drafts', { step: 1, data: {} }],
    ] as const) {
      expect((await call(token.desk, 'POST', url, body)).status, url).toBe(404);
    }
  });
});
