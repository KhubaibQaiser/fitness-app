import { readFileSync } from 'node:fs';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { z } from '@hono/zod-openapi';
import { and, eq } from 'drizzle-orm';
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
import { progressResponse, updateCheckInBody, verdictReasonSchema } from '../src/schemas';

const JWT_SECRET = 'a-test-jwt-access-secret-that-is-long-enough';
const PASSWORD = 'check-ins-test-password';
const REQUIRED_TITLE = "Enter today's weight and the week's adherence";

const manifest = tenantManifestSchema.parse(
  JSON.parse(
    readFileSync(path.resolve(import.meta.dirname, '../../../infra/tenants/pilot.json'), 'utf8'),
  ),
);

let app: App;
let db: Db;
let seeded: SeedResult;
let token = '';
let completedId = '';
const sql: string[] = [];

const send = (method: 'POST' | 'PATCH', url: string, body?: unknown, key?: string) =>
  app.request(url, {
    method,
    headers: {
      authorization: `Bearer ${token}`,
      ...(key === undefined ? {} : { 'idempotency-key': key }),
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });

beforeAll(async () => {
  resetManifestCache();
  resetRegistryCache();
  resetPrincipalCache();
  const pglite = drizzle(new PGlite(), {
    schema: s,
    logger: { logQuery: (query) => void sql.push(query) },
  });
  await migrate(pglite, {
    migrationsFolder: path.resolve(import.meta.dirname, '../../../packages/db/migrations'),
  });
  db = pglite as unknown as Db;
  seeded = await seed(db, {
    coachPasswordHash: await hashPassword(PASSWORD),
    tenantManifest: manifest as unknown as Record<string, unknown>,
    tenantSlug: manifest.slug,
  });
  const [completed] = await db
    .select({ id: s.checkIns.id })
    .from(s.checkIns)
    .where(and(eq(s.checkIns.clientId, seeded.demoClientId), eq(s.checkIns.status, 'COMPLETED')))
    .limit(1);
  if (!completed) throw new Error('seed missing a completed check-in');
  completedId = completed.id;

  app = buildApp({ db, manifest, env: { JWT_ACCESS_SECRET: JWT_SECRET, AI_MODE: 'fallback' } });
  const res = await app.request('/v1/auth/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json', [TOKEN_TRANSPORT_HEADER]: TOKEN_TRANSPORT_BODY },
    body: JSON.stringify({ email: 'coach@pilot.local', password: PASSWORD }),
  });
  expect(res.status).toBe(200);
  token = ((await res.json()) as { accessToken: string }).accessToken;
});

/** Each body leaves out weight, adherence or both (rulings O9); `field` is what the detail names. */
const MISSING: { name: string; body: unknown; fields: string[] }[] = [
  { name: 'no vitals', body: { adherenceRating: 4 }, fields: ['vitals'] },
  {
    name: 'a null weight',
    body: { vitals: { weightKg: null }, adherenceRating: 4 },
    fields: ['vitals.weightKg'],
  },
  { name: 'no adherence', body: { vitals: { weightKg: 84 } }, fields: ['adherenceRating'] },
  {
    name: 'neither',
    body: { coachNotes: 'Notes only' },
    fields: ['vitals', 'adherenceRating'],
  },
  { name: 'an empty object', body: {}, fields: ['vitals', 'adherenceRating'] },
  { name: 'no body at all', body: undefined, fields: ['vitals', 'adherenceRating'] },
];

const routes = () =>
  [
    ['POST', `/v1/clients/${seeded.demoClientId}/check-ins`],
    ['PATCH', `/v1/check-ins/${completedId}`],
  ] as const;

describe('check-in inputs are required (rulings O9, F7.8)', () => {
  for (const { name, body, fields } of MISSING) {
    it(`answers 422 with the sentence title on create and update: ${name}`, async () => {
      for (const [method, url] of routes()) {
        const res = await send(method, url, body);
        expect(res.status, `${method} ${name}`).toBe(422);
        const problem = (await res.json()) as { code: string; title: string; detail: string };
        expect(problem.code, `${method} ${name}`).toBe('VALIDATION_FAILED');
        expect(problem.title, `${method} ${name}`).toBe(REQUIRED_TITLE);
        for (const field of fields) {
          expect(problem.detail, `${method} ${name}`).toContain(`${field}:`);
        }
      }
    });
  }

  it('answers 422 with the sentence title on create: vitals without a weight', async () => {
    const res = await send('POST', `/v1/clients/${seeded.demoClientId}/check-ins`, {
      vitals: { waistCm: 90 },
      adherenceRating: 4,
    });
    expect(res.status).toBe(422);
    const problem = (await res.json()) as { title: string; detail: string };
    expect(problem.title).toBe(REQUIRED_TITLE);
    expect(problem.detail).toContain('vitals.weightKg:');
  });

  it('keeps the general title for a value that is there but invalid', async () => {
    for (const [method, url] of routes()) {
      const res = await send(method, url, { vitals: { weightKg: 84 }, adherenceRating: 7 });
      expect(res.status, method).toBe(422);
      const problem = (await res.json()) as { title: string; detail: string };
      expect(problem.title, method).toBe('Request validation failed');
      expect(problem.detail, method).toContain('adherenceRating:');
    }
  });

  it('keeps the general title for a bad path id', async () => {
    const res = await send('PATCH', '/v1/check-ins/not-a-uuid', {
      vitals: { weightKg: 84 },
      adherenceRating: 4,
    });
    expect(res.status).toBe(422);
    expect(((await res.json()) as { title: string }).title).toBe('Request validation failed');
  });

  it('accepts weight and adherence on update', async () => {
    const res = await send('PATCH', `/v1/check-ins/${completedId}`, {
      vitals: { weightKg: 84.2 },
      adherenceRating: 4,
    });
    expect(res.status).toBe(200);
  });
});

describe('other routes keep their validation problem body', () => {
  it('answers a two-issue vitals write with the same title, code and detail as before', async () => {
    const res = await send('POST', `/v1/clients/${seeded.demoClientId}/vitals`, {
      weightKg: 5,
      bodyFatPct: 1,
    });
    expect(res.status).toBe(422);
    expect(res.headers.get('content-type')).toBe('application/problem+json');
    const { requestId: _requestId, ...body } = (await res.json()) as Record<string, unknown>;
    expect(body).toEqual({
      type: 'https://gymos.app/problems/validation-failed',
      title: 'Request validation failed',
      status: 422,
      code: 'VALIDATION_FAILED',
      detail:
        'weightKg: Too small: expected number to be >=20; bodyFatPct: Too small: expected number to be >=2',
      errors: [
        { pointer: '#/weightKg', detail: 'Too small: expected number to be >=20' },
        { pointer: '#/bodyFatPct', detail: 'Too small: expected number to be >=2' },
      ],
    });
  });
});

/** The verdict type each reason code belongs to (bug 8). */
const VERDICT_OF_REASON: Record<string, string> = {
  NOT_ENOUGH_WEIGH_INS: 'INSUFFICIENT_DATA',
  TOO_EARLY_TO_TELL: 'INSUFFICIENT_DATA',
  RED_FLAG: 'REFER_REVIEW',
  ON_TRACK: 'HOLD',
  PLATEAU: 'PLATEAU_PROTOCOL',
  LOW_ADHERENCE: 'ADHERENCE_FOCUS',
  OFF_TARGET: 'ADJUST_TARGETS',
};

const weightProgress = z.strictObject({
  change: z.strictObject({ changeKg: z.number(), days: z.number(), weighIns: z.number().int() }),
  pace: z.strictObject({
    kgPerWeek: z.number(),
    lowKgPerWeek: z.number(),
    highKgPerWeek: z.number(),
    marginKgPerWeek: z.number(),
  }),
});

type StoredVerdict = {
  type: string;
  reasons: string[];
  reasonData?: unknown[];
  progress?: unknown;
};

/** The reasons arrive as data the schema documents, coded for the verdict, beside the strings. */
const expectReasonData = (verdict: StoredVerdict | null | undefined, where: string) => {
  expect(verdict, where).toBeTruthy();
  if (!verdict) return;
  expect(verdict.reasons.length, where).toBeGreaterThan(0);
  const data = z.array(verdictReasonSchema).min(1).parse(verdict.reasonData);
  for (const reason of data) expect(VERDICT_OF_REASON[reason.code], where).toBe(verdict.type);
};

const get = (url: string) => app.request(url, { headers: { authorization: `Bearer ${token}` } });

describe('verdict reasons as data on every response (F7.8, bug 8)', () => {
  it('on create, update, detail, history and the progress series', async () => {
    const created = await send('POST', `/v1/clients/${seeded.demoClientId}/check-ins`, {
      vitals: { weightKg: 84 },
      adherenceRating: 4,
    });
    expect(created.status).toBe(200);
    const { checkInId, verdict } = (await created.json()) as {
      checkInId: string;
      verdict: StoredVerdict;
    };
    expectReasonData(verdict, 'POST');
    const progress = weightProgress.parse(verdict.progress);

    const updated = await send('PATCH', `/v1/check-ins/${checkInId}`, {
      vitals: { weightKg: 83.8 },
      adherenceRating: 3,
    });
    expect(updated.status).toBe(200);
    const rerun = ((await updated.json()) as { verdict: StoredVerdict }).verdict;
    expectReasonData(rerun, 'PATCH');
    expect(weightProgress.parse(rerun.progress).change.changeKg).toBeCloseTo(
      progress.change.changeKg - 0.2,
      6,
    );

    const detail = await get(`/v1/check-ins/${checkInId}`);
    expect(detail.status).toBe(200);
    const stored = ((await detail.json()) as { engineOutput: StoredVerdict | null }).engineOutput;
    expectReasonData(stored, 'GET detail');
    expect(stored?.progress).toEqual(rerun.progress);

    const history = await get(`/v1/clients/${seeded.demoClientId}/check-ins`);
    expect(history.status).toBe(200);
    const items = (
      (await history.json()) as {
        items: { id: string; engineOutput: StoredVerdict | null }[];
      }
    ).items;
    expectReasonData(items.find((row) => row.id === checkInId)?.engineOutput, 'GET history');

    const series = await get(`/v1/clients/${seeded.demoClientId}/progress`);
    expect(series.status).toBe(200);
    const event = progressResponse
      .parse(await series.json())
      .events.find((e) => e.kind === 'CHECK_IN' && e.id === checkInId);
    if (event?.kind !== 'CHECK_IN' || event.verdict === null) {
      throw new Error('verdict missing from the series');
    }
    expect(event.verdictReasons?.length, 'GET progress').toBeGreaterThan(0);
    for (const reason of event.verdictReasons ?? []) {
      expect(VERDICT_OF_REASON[reason.code], 'GET progress').toBe(event.verdict);
    }
  });

  it('a verdict stored before F7.8 has no reason data: the series says null, the row is as stored', async () => {
    const [row] = await db
      .select({ id: s.checkIns.id, engineOutput: s.checkIns.engineOutput })
      .from(s.checkIns)
      .where(and(eq(s.checkIns.clientId, seeded.demoClientId), eq(s.checkIns.status, 'COMPLETED')))
      .limit(1);
    if (!row?.engineOutput) throw new Error('seed missing a stored verdict');
    const { reasonData: _dropped, ...older } = row.engineOutput;
    await db.update(s.checkIns).set({ engineOutput: older }).where(eq(s.checkIns.id, row.id));

    const series = progressResponse.parse(
      await (await get(`/v1/clients/${seeded.demoClientId}/progress`)).json(),
    );
    const event = series.events.find((e) => e.kind === 'CHECK_IN' && e.id === row.id);
    expect(event).toMatchObject({ verdict: older.type, verdictReasons: null });

    const detail = (await (await get(`/v1/check-ins/${row.id}`)).json()) as {
      engineOutput: StoredVerdict;
    };
    expect(detail.engineOutput.reasonData).toBeUndefined();
    expect(detail.engineOutput.reasons.length).toBeGreaterThan(0);
  });
});

type Detail = Record<string, unknown> & { vitalsId: string | null; coachNotes: string | null };

/** The check-in's readings now: the detail answer plus the linked vitals row (arm and thigh). */
const readingsOf = async (id: string) => {
  const res = await get(`/v1/check-ins/${id}`);
  expect(res.status).toBe(200);
  const detail = (await res.json()) as Detail;
  const [linked] = await db
    .select()
    .from(s.vitals)
    .where(eq(s.vitals.id, detail.vitalsId ?? ''))
    .limit(1);
  if (!linked) throw new Error('check-in has no linked vitals');
  return { detail, linked };
};

const patchVerdict = async (body: unknown) => {
  const res = await send('PATCH', `/v1/check-ins/${completedId}`, body);
  expect(res.status).toBe(200);
  return ((await res.json()) as { verdict: StoredVerdict }).verdict;
};

describe('a re-run keeps the readings it was not sent (fix round 1, item 1)', () => {
  // Enough weigh-ins over enough days before the check-in, so the engine reaches its red-flag check.
  beforeAll(async () => {
    const [row] = await db
      .select({ scheduledFor: s.checkIns.scheduledFor, outletId: s.checkIns.outletId })
      .from(s.checkIns)
      .where(eq(s.checkIns.id, completedId));
    if (!row) throw new Error('completed check-in missing');
    const day = Date.parse(`${row.scheduledFor}T12:00:00Z`);
    await db.insert(s.vitals).values(
      [3, 7, 10, 14, 18, 21].map((back, i) => ({
        clientId: seeded.demoClientId,
        outletId: row.outletId,
        recordedAt: new Date(day - back * 86_400_000).toISOString(),
        recordedBy: seeded.coachUserId,
        source: 'coach' as const,
        weightKg: 86 - i * 0.2,
      })),
    );
  });

  it('keeps a crisis blood pressure, its verdict, the heart rate, arm and thigh when only a weight is sent', async () => {
    const first = await patchVerdict({
      vitals: {
        weightKg: 84,
        bpSystolic: 190,
        bpDiastolic: 125,
        restingHr: 70,
        armCm: 35,
        thighCm: 58,
        waistCm: 90,
      },
      adherenceRating: 4,
      coachNotes: 'Felt dizzy',
    });
    expect(first.type).toBe('REFER_REVIEW');

    const rerun = await patchVerdict({ vitals: { weightKg: 83.5 }, adherenceRating: 4 });
    expect(rerun.type).toBe('REFER_REVIEW');

    const { detail, linked } = await readingsOf(completedId);
    expect(detail).toMatchObject({
      weightKg: 83.5,
      bpSystolic: 190,
      bpDiastolic: 125,
      restingHr: 70,
      waistCm: 90,
      coachNotes: 'Felt dizzy',
    });
    expect(linked).toMatchObject({ armCm: 35, thighCm: 58, weightKg: 83.5 });
  });

  it('replaces a reading sent with a value', async () => {
    await patchVerdict({ vitals: { weightKg: 83.5, restingHr: 66 }, adherenceRating: 4 });
    const { detail } = await readingsOf(completedId);
    expect(detail).toMatchObject({ restingHr: 66, bpSystolic: 190 });
  });

  it('clears a reading sent as an explicit null, and the notes sent as null', async () => {
    const verdict = await patchVerdict({
      vitals: { weightKg: 83.5, bpSystolic: null, bpDiastolic: null, armCm: null },
      adherenceRating: 4,
      coachNotes: null,
    });
    expect(verdict.type).not.toBe('REFER_REVIEW');
    const { detail, linked } = await readingsOf(completedId);
    expect(detail).toMatchObject({
      bpSystolic: null,
      bpDiastolic: null,
      restingHr: 66,
      waistCm: 90,
      coachNotes: null,
    });
    expect(linked).toMatchObject({ armCm: null, thighCm: 58 });
  });

  it('keeps the stored weight when an edit leaves it out (issue 860)', async () => {
    await patchVerdict({ vitals: { weightKg: 90 }, adherenceRating: 4 });
    await patchVerdict({ vitals: {}, adherenceRating: 4, coachNotes: 'Slept badly' });
    const { detail } = await readingsOf(completedId);
    expect(detail).toMatchObject({ weightKg: 90, coachNotes: 'Slept badly' });
  });

  it('asks for the weight when the check-in holds none', async () => {
    const { detail } = await readingsOf(completedId);
    await db.update(s.checkIns).set({ vitalsId: null }).where(eq(s.checkIns.id, completedId));
    const res = await send('PATCH', `/v1/check-ins/${completedId}`, {
      vitals: { waistCm: 90 },
      adherenceRating: 4,
    });
    await db
      .update(s.checkIns)
      .set({ vitalsId: detail.vitalsId })
      .where(eq(s.checkIns.id, completedId));
    expect(res.status).toBe(422);
    expect(await res.json()).toMatchObject({
      code: 'WEIGHT_REQUIRED',
      title: "Enter today's weight",
    });
  });

  it('names only what is wrong when an edit without a weight is refused', async () => {
    const res = await send('PATCH', `/v1/check-ins/${completedId}`, {
      vitals: { waistCm: 900 },
      adherenceRating: 4,
    });
    expect(res.status).toBe(422);
    expect(await res.json()).toMatchObject({ title: 'Request validation failed' });
  });

  it('still refuses a null weight on update', async () => {
    const res = await send('PATCH', `/v1/check-ins/${completedId}`, {
      vitals: { weightKg: null },
      adherenceRating: 4,
    });
    expect(res.status).toBe(422);
  });

  it('a new check-in does not accept null readings', async () => {
    const res = await send('POST', `/v1/clients/${seeded.demoClientId}/check-ins`, {
      vitals: { weightKg: 84, bpSystolic: null },
      adherenceRating: 4,
    });
    expect(res.status).toBe(422);
  });
});

describe('two edits at once lose no reading (fix round 2, API lock)', () => {
  const ROUNDS = 12;

  it("locks the client's attention row before it looks for a newer completed check-in", async () => {
    sql.length = 0;
    await patchVerdict({ vitals: { weightKg: 84 }, adherenceRating: 4 });
    const lock = sql.findIndex((q) => q.includes('insert into "client_attention"'));
    const newest = sql.findIndex((q) => /from "check_ins".*order by .*"completed_at"/.test(q));
    expect(lock).toBeGreaterThanOrEqual(0);
    expect(lock).toBeLessThan(newest);
  });

  // The in-memory database runs one connection, so the race may not show here; this proves the
  // lock by order: the check-in row is locked before any vitals row is read or written.
  it('locks the check-in row before it reads or writes any vitals row', async () => {
    sql.length = 0;
    await patchVerdict({ vitals: { weightKg: 84 }, adherenceRating: 4 });
    const lock = sql.findIndex((q) => q.includes('from "check_ins"') && /for update/i.test(q));
    const firstVitals = sql.findIndex((q) => q.includes('"vitals"') && !/for update/i.test(q));
    expect(lock).toBeGreaterThanOrEqual(0);
    expect(lock).toBeLessThan(firstVitals);
    const write = sql.findIndex((q) => /update "check_ins" set .*"engine_output"/.test(q));
    expect(write).toBeGreaterThan(sql.findIndex((q) => q.includes('insert into "vitals"')));
  });

  it('keeps both readings and a verdict that matches them, every round', async () => {
    for (let round = 0; round < ROUNDS; round += 1) {
      const reset = await send('PATCH', `/v1/check-ins/${completedId}`, {
        vitals: { weightKg: 84, bpSystolic: null, bpDiastolic: null, restingHr: 60 },
        adherenceRating: 4,
      });
      expect(reset.status).toBe(200);

      const [a, b] = await Promise.all([
        send('PATCH', `/v1/check-ins/${completedId}`, {
          vitals: { weightKg: 84, bpSystolic: 190, bpDiastolic: 125 },
          adherenceRating: 4,
        }),
        send('PATCH', `/v1/check-ins/${completedId}`, {
          vitals: { weightKg: 84, restingHr: 70 },
          adherenceRating: 4,
        }),
      ]);
      expect([a.status, b.status], `round ${round}`).toEqual([200, 200]);

      const { detail } = await readingsOf(completedId);
      expect(detail, `round ${round}`).toMatchObject({ bpSystolic: 190, restingHr: 70 });
      expect((detail.engineOutput as { type: string }).type, `round ${round}`).toBe('REFER_REVIEW');
    }
  });
});

describe('a malformed id names its field by pointer (RFC 9457 section 3)', () => {
  it('points at #/clientId for a client route and #/id for a check-in route', async () => {
    for (const [url, pointer] of [
      ['/v1/clients/not-a-uuid', '#/clientId'],
      ['/v1/check-ins/not-a-uuid', '#/id'],
    ] as const) {
      const res = await get(url);
      expect(res.status, url).toBe(422);
      const body = (await res.json()) as { code: string; errors?: { pointer: string }[] };
      expect(body.code, url).toBe('VALIDATION_FAILED');
      expect(
        body.errors?.map((e) => e.pointer),
        url,
      ).toEqual([pointer]);
    }
  });
});

describe('a check-in names the one it completes (O543)', () => {
  const url = () => `/v1/clients/${seeded.demoClientId}/check-ins`;
  const body = { vitals: { weightKg: 84 }, adherenceRating: 4 };

  const dueOf = async (clientId: string) => {
    const [row] = await db
      .select()
      .from(s.checkIns)
      .where(and(eq(s.checkIns.clientId, clientId), eq(s.checkIns.status, 'DUE')));
    if (!row) throw new Error('no due check-in');
    return row;
  };

  const recordOf = async (clientId: string) => ({
    checkIns: await db
      .select()
      .from(s.checkIns)
      .where(eq(s.checkIns.clientId, clientId))
      .orderBy(s.checkIns.id),
    vitals: await db
      .select()
      .from(s.vitals)
      .where(eq(s.vitals.clientId, clientId))
      .orderBy(s.vitals.id),
  });

  const problemOf = async (res: Response) => {
    const { requestId: _requestId, ...rest } = (await res.json()) as Record<string, unknown>;
    return rest;
  };

  it('completes that check-in, and a repeat gets 409 and changes nothing', async () => {
    const due = await dueOf(seeded.demoClientId);
    const first = await send('POST', url(), { ...body, checkInId: due.id });
    expect(first.status).toBe(200);
    expect(((await first.json()) as { checkInId: string }).checkInId).toBe(due.id);
    const before = await recordOf(seeded.demoClientId);

    const again = await send('POST', url(), { ...body, checkInId: due.id });
    expect(again.status).toBe(409);
    expect(again.headers.get('content-type')).toContain('application/problem+json');
    expect(await problemOf(again)).toMatchObject({ code: 'CHECKIN_ALREADY_COMPLETED' });
    expect(await recordOf(seeded.demoClientId)).toEqual(before);
    expect((await dueOf(seeded.demoClientId)).scheduledFor > due.scheduledFor).toBe(true);
  });

  it("answers another client's check-in like an unknown one, and changes neither client", async () => {
    const [client] = await db
      .insert(s.clients)
      .values({ outletId: seeded.outletId, name: 'Other client', sex: 'F' })
      .returning();
    if (!client) throw new Error('client insert failed');
    const [goal] = await db
      .insert(s.clientGoals)
      .values({
        clientId: client.id,
        outletId: seeded.outletId,
        preset: 'LOSE',
        rate: 'STANDARD',
        startDate: '2026-07-01',
        startWeightKg: 80,
        expectedWeeklyDeltaKg: -0.5,
      })
      .returning();
    if (!goal) throw new Error('goal insert failed');
    const [foreign] = await db
      .insert(s.checkIns)
      .values({
        clientId: client.id,
        outletId: seeded.outletId,
        goalId: goal.id,
        scheduledFor: '2026-07-30',
      })
      .returning();
    if (!foreign) throw new Error('check-in insert failed');
    const before = [await recordOf(client.id), await recordOf(seeded.demoClientId)];

    const other = await send('POST', url(), { ...body, checkInId: foreign.id });
    const unknown = await send('POST', url(), { ...body, checkInId: crypto.randomUUID() });
    expect(other.status).toBe(404);
    expect(unknown.status).toBe(404);
    expect(await problemOf(other)).toEqual(await problemOf(unknown));
    expect([await recordOf(client.id), await recordOf(seeded.demoClientId)]).toEqual(before);
  });

  it('refuses one that was skipped, and stores no weigh-in', async () => {
    const due = await dueOf(seeded.demoClientId);
    await db.update(s.checkIns).set({ status: 'SKIPPED' }).where(eq(s.checkIns.id, due.id));
    const before = await recordOf(seeded.demoClientId);
    const res = await send('POST', url(), { ...body, checkInId: due.id });
    expect(res.status).toBe(422);
    expect(await problemOf(res)).toMatchObject({ code: 'NO_DUE_CHECKIN' });
    expect(await recordOf(seeded.demoClientId)).toEqual(before);
    await db.update(s.checkIns).set({ status: 'DUE' }).where(eq(s.checkIns.id, due.id));
  });

  it('without an id takes the oldest one that is due', async () => {
    const due = await dueOf(seeded.demoClientId);
    const res = await send('POST', url(), body);
    expect(res.status).toBe(200);
    expect(((await res.json()) as { checkInId: string }).checkInId).toBe(due.id);
  });

  it('locks the check-in row before it writes the weigh-in', async () => {
    const due = await dueOf(seeded.demoClientId);
    sql.length = 0;
    expect((await send('POST', url(), { ...body, checkInId: due.id })).status).toBe(200);
    const lock = sql.findIndex((q) => q.includes('from "check_ins"') && /for update/i.test(q));
    expect(lock).toBeGreaterThanOrEqual(0);
    expect(lock).toBeLessThan(sql.findIndex((q) => q.includes('insert into "vitals"')));
  });

  it.each([
    ['the completed check-in', 'update', 'check_ins'],
    ['the next check-in', 'insert', 'check_ins'],
    ['the attention score', 'insert or update', 'client_attention'],
    ['the audit row', 'insert', 'audit_log'],
  ])(
    'keeps no weigh-in when the database refuses %s, and the same request then works',
    async (_what, event, table) => {
      const due = await dueOf(seeded.demoClientId);
      const before = await recordOf(seeded.demoClientId);
      const key = crypto.randomUUID();
      const request = { ...body, checkInId: due.id };
      await db.execute(`create or replace function refuse_write() returns trigger language plpgsql
        as $$ begin raise exception 'write refused'; end $$`);
      await db.execute(`create trigger refuse before ${event} on ${table}
        for each row execute function refuse_write()`);
      sql.length = 0;
      const refused = await send('POST', url(), request, key);
      const wroteWeighIn = sql.some((q) => q.includes('insert into "vitals"'));
      await db.execute(`drop trigger refuse on ${table}`);

      expect(refused.status).toBe(500);
      expect(wroteWeighIn).toBe(true);
      expect(await recordOf(seeded.demoClientId)).toEqual(before);

      const again = await send('POST', url(), request, key);
      expect(again.status).toBe(200);
      expect(((await again.json()) as { checkInId: string }).checkInId).toBe(due.id);
      expect((await recordOf(seeded.demoClientId)).vitals).toHaveLength(before.vitals.length + 1);
    },
  );

  it('locks the active goal before the check-in, in the order a new goal does', async () => {
    const firstTouch = (table: string, pattern: RegExp) =>
      sql.findIndex((q) => q.includes(`"${table}"`) && pattern.test(q));
    const due = await dueOf(seeded.demoClientId);

    sql.length = 0;
    expect((await send('POST', url(), { ...body, checkInId: due.id })).status).toBe(200);
    const goalLock = firstTouch('client_goals', /for no key update/i);
    expect(goalLock).toBeGreaterThanOrEqual(0);
    expect(goalLock).toBeLessThan(firstTouch('check_ins', /./));

    sql.length = 0;
    const goal = { preset: 'LOSE', rate: 'STANDARD', startWeightKg: 84, targetWeightKg: 78 };
    const created = await send('POST', `/v1/clients/${seeded.demoClientId}/goals`, goal);
    expect(created.status).toBe(200);
    const goalUpdate = firstTouch('client_goals', /^update/);
    expect(goalUpdate).toBeGreaterThanOrEqual(0);
    expect(goalUpdate).toBeLessThan(firstTouch('check_ins', /./));
  });

  it('without an id, picks the check-in before it waits for the goal', async () => {
    sql.length = 0;
    expect((await send('POST', url(), body)).status).toBe(200);
    const pick = sql.findIndex((q) => q.includes('from "check_ins"') && !/for update/i.test(q));
    const goalLock = sql.findIndex((q) => /from "client_goals".*for no key update/i.test(q));
    expect(pick).toBeGreaterThanOrEqual(0);
    expect(pick).toBeLessThan(goalLock);
  });

  it('an edit takes no check-in id in its body', () => {
    expect('checkInId' in updateCheckInBody.shape).toBe(false);
  });
});

describe('applying the new calories for a client who needs a reason', () => {
  const REASON = 'Cleared by a doctor';
  const newTargets = { kcal: 1700, proteinG: 120, fatG: 55, carbsG: 180, fiberG: 25 };

  const adjusted = async (pregnant: boolean) => {
    const [client] = await db
      .insert(s.clients)
      .values({
        outletId: seeded.outletId,
        name: 'Reason client',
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
    const [goal] = await db
      .insert(s.clientGoals)
      .values({
        clientId: client.id,
        outletId: seeded.outletId,
        preset: 'MAINTAIN',
        rate: 'STANDARD',
        startDate: '2026-10-01',
        startWeightKg: 65,
        expectedWeeklyDeltaKg: 0,
      })
      .returning();
    if (!goal) throw new Error('goal insert failed');
    const [checkIn] = await db
      .insert(s.checkIns)
      .values({
        clientId: client.id,
        outletId: seeded.outletId,
        goalId: goal.id,
        scheduledFor: '2026-10-15',
        status: 'COMPLETED',
        engineOutput: { type: 'ADJUST_TARGETS', newTargets },
      })
      .returning();
    if (!checkIn) throw new Error('check-in insert failed');
    return { clientId: client.id, url: `/v1/check-ins/${checkIn.id}/apply` };
  };
  const plansOf = (clientId: string) =>
    db.select().from(s.mealPlans).where(eq(s.mealPlans.clientId, clientId));
  const generationsOf = (clientId: string) =>
    db.select().from(s.planGenerations).where(eq(s.planGenerations.clientId, clientId));

  it('refuses without a reason, with or without an empty body, and names why', async () => {
    const { clientId, url } = await adjusted(true);
    for (const body of [undefined, {}]) {
      const res = await send('POST', url, body);
      expect(res.status).toBe(422);
      expect(await res.json()).toMatchObject({
        code: 'BLOCKED_REQUIRES_OVERRIDE',
        title: 'Adjustment generation failed',
        detail: 'PREGNANCY',
      });
    }
    expect(await plansOf(clientId)).toEqual([]);
  });

  it('makes a draft with a reason, and logs who gave it and when', async () => {
    const { clientId, url } = await adjusted(true);
    const res = await send('POST', url, { override: { reason: ` ${REASON} ` } });
    expect(res.status, await res.clone().text()).toBe(200);
    expect(await plansOf(clientId)).toMatchObject([{ status: 'DRAFT', targets: newTargets }]);
    const [generation] = await generationsOf(clientId);
    const log = z
      .object({ byUserId: z.uuid(), reason: z.string(), at: z.iso.datetime({ offset: true }) })
      .parse(generation?.override);
    const [coach] = await db
      .select({ userId: s.coaches.userId })
      .from(s.coaches)
      .where(eq(s.coaches.id, seeded.coachId));
    expect(log).toMatchObject({ byUserId: coach?.userId, reason: REASON });
  });

  it.each([
    ['too short', 'ok'],
    ['too long', 'x'.repeat(501)],
  ])('refuses a reason that is %s, and does not repeat it', async (_what, reason) => {
    const { clientId, url } = await adjusted(true);
    const res = await send('POST', url, { override: { reason } });
    expect(res.status).toBe(422);
    const answer = await res.text();
    expect(answer).toContain('VALIDATION_FAILED');
    expect(answer).not.toContain(`"${reason}"`);
    expect(await generationsOf(clientId)).toEqual([]);
  });

  it('answers a client without a gate as before, with no body', async () => {
    const { clientId, url } = await adjusted(false);
    expect((await send('POST', url)).status).toBe(200);
    expect(await plansOf(clientId)).toHaveLength(1);
    expect((await generationsOf(clientId))[0]?.override).toBeNull();
  });

  it('a try with a reason is not answered with the refusal before it, and its repeat makes no second draft', async () => {
    const { clientId, url } = await adjusted(true);
    const first = crypto.randomUUID();
    const second = crypto.randomUUID();
    expect((await send('POST', url, undefined, first)).status).toBe(422);
    const body = { override: { reason: REASON } };
    const made = await send('POST', url, body, second);
    expect(made.status).toBe(200);
    const again = await send('POST', url, body, second);
    expect(again.headers.get('x-idempotent-replay')).toBe('true');
    expect(await again.json()).toEqual(await made.json());
    expect(await plansOf(clientId)).toHaveLength(1);
  });
});
