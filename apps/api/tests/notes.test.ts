import { readFileSync } from 'node:fs';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import { beforeAll, describe, expect, it } from 'vitest';
import { TOKEN_TRANSPORT_BODY, TOKEN_TRANSPORT_HEADER } from '@gymos/core';
import {
  dbTimestampToMillis,
  iso,
  nowIso,
  parseDbTimestamp,
  schema as s,
  seed,
  type Db,
} from '@gymos/db';
import { hashPassword, resetPrincipalCache } from '@gymos/modules/identity';
import {
  resetManifestCache,
  resetRegistryCache,
  tenantManifestSchema,
} from '@gymos/modules/tenancy';
import { buildApp, type App } from '../src/app';

const JWT_SECRET = 'a-test-jwt-access-secret-that-is-long-enough';
const PASSWORD = 'notes-test-password';

const manifest = tenantManifestSchema.parse(
  JSON.parse(
    readFileSync(path.resolve(import.meta.dirname, '../../../infra/tenants/pilot.json'), 'utf8'),
  ),
);

let app: App;
let db: Db;
let token = '';
let clientId = '';

const post = (body: unknown, headers: Record<string, string> = {}) =>
  app.request(`/v1/clients/${clientId}/notes`, {
    method: 'POST',
    headers: {
      authorization: `Bearer ${token}`,
      'content-type': 'application/json',
      ...headers,
    },
    body: JSON.stringify(body),
  });

type Note = { id: string; body: string; createdAt: string };

const noteOf = async (res: Response) => {
  expect(res.status).toBe(200);
  return (await res.json()) as Note;
};

const listed = async () => {
  const res = await app.request(`/v1/clients/${clientId}/notes`, {
    headers: { authorization: `Bearer ${token}` },
  });
  return ((await res.json()) as { items: Note[] }).items;
};

const rowOf = async (id: string) =>
  (await db.select().from(s.coachNotes).where(eq(s.coachNotes.id, id)))[0];

const fromNow = (by: { minutes?: number; days?: number; years?: number }) =>
  iso(parseDbTimestamp(nowIso()).plus(by).toUTC());

const stored = async () =>
  (await db.select().from(s.coachNotes).where(eq(s.coachNotes.clientId, clientId))).map(
    (n) => n.body,
  );

beforeAll(async () => {
  resetManifestCache();
  resetRegistryCache();
  resetPrincipalCache();
  const pglite = drizzle(new PGlite(), { schema: s });
  await migrate(pglite, {
    migrationsFolder: path.resolve(import.meta.dirname, '../../../packages/db/migrations'),
  });
  db = pglite as unknown as Db;
  const seeded = await seed(db, {
    coachPasswordHash: await hashPassword(PASSWORD),
    tenantManifest: manifest as unknown as Record<string, unknown>,
    tenantSlug: manifest.slug,
  });
  clientId = seeded.demoClientId;
  app = buildApp({ db, manifest, env: { JWT_ACCESS_SECRET: JWT_SECRET, AI_MODE: 'fallback' } });
  const res = await app.request('/v1/auth/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json', [TOKEN_TRANSPORT_HEADER]: TOKEN_TRANSPORT_BODY },
    body: JSON.stringify({ email: 'coach@pilot.local', password: PASSWORD }),
  });
  token = ((await res.json()) as { accessToken: string }).accessToken;
});

describe('POST /v1/clients/{clientId}/notes', () => {
  it('stores formatting and safe links exactly', async () => {
    const body =
      '<p><b>Good</b> <i>week</i>.</p><ul><li><a href="https://example.com/a?b=1&amp;c=2">guide</a></li></ul><ol><li><a href="mailto:c@x.io">mail</a></li></ol>';
    const res = await post({ body });
    expect(res.status).toBe(200);
    expect(((await res.json()) as { body: string }).body).toBe(body);
    expect(await stored()).toContain(body);
  });

  it('stores the cleaned note, not what was sent', async () => {
    const res = await post({
      body: '<html><p onclick="x()">Hi <img src=x onerror=alert(1)><script>alert(1)</script></p></html>',
    });
    expect(res.status).toBe(200);
    expect(((await res.json()) as { body: string }).body).toBe('<p>Hi </p>');
    expect(await stored()).toContain('<p>Hi </p>');
  });

  it.each([
    '<script>alert(1)</script>',
    '<p></p>',
    '<a href="javascript:alert(1)">x</a>',
    '<a href="JAVASCRIPT:alert(1)">x</a>',
    '<a href="java&#x09;script:alert(1)">x</a>',
    '<a href="data:text/html,hi">x</a>',
    '<a href="vbscript:msgbox(1)">x</a>',
    'a\u0001b',
  ])('refuses %j with a fixed 422 and stores nothing', async (body) => {
    const before = (await stored()).length;
    const res = await post({ body });
    expect(res.status).toBe(422);
    const problem = (await res.json()) as Record<string, unknown>;
    expect(problem).toMatchObject({ code: 'NOTE_REFUSED', status: 422 });
    expect(problem.detail).toBeUndefined();
    expect((await stored()).length).toBe(before);
  });

  it('refuses a note over 4000 characters', async () => {
    expect((await post({ body: 'a'.repeat(4001) })).status).toBe(422);
  });
});

describe('the time a note was written', () => {
  it('places a note sent late under a newer one, at the time it was written', async () => {
    const newer = await noteOf(await post({ body: 'written second' }));
    const writtenAt = fromNow({ minutes: -20 });
    const late = await noteOf(await post({ body: 'written first', writtenAt }));
    expect(dbTimestampToMillis(late.createdAt)).toBe(dbTimestampToMillis(writtenAt));
    const ids = (await listed()).map((n) => n.id);
    expect(ids.indexOf(newer.id)).toBeLessThan(ids.indexOf(late.id));
    expect((await listed()).find((n) => n.id === late.id)).toEqual(late);
  });

  it.each([{ minutes: 2 }, { days: 1 }])(
    'stores the server time for a time %j ahead',
    async (ahead) => {
      const note = await noteOf(await post({ body: 'ahead', writtenAt: fromNow(ahead) }));
      expect(dbTimestampToMillis(note.createdAt)).toBeLessThanOrEqual(
        dbTimestampToMillis(nowIso()),
      );
      const row = await rowOf(note.id);
      expect(row?.writtenAt).toBe(row?.createdAt);
    },
  );

  it('keeps the stored time when none is sent', async () => {
    const note = await noteOf(await post({ body: 'no time' }));
    const row = await rowOf(note.id);
    expect(row?.writtenAt).toBeNull();
    expect(note.createdAt).toBe(row?.createdAt);
  });

  it.each(['yesterday', '2026-12-25T10:00:00', '2026-12-25', null, fromNow({ years: -11 })])(
    'refuses %j and stores nothing',
    async (writtenAt) => {
      const before = (await stored()).length;
      expect((await post({ body: 'bad time', writtenAt })).status).toBe(422);
      expect((await stored()).length).toBe(before);
    },
  );

  it.each([
    ['2026-12-20T10:00:00+23:59', '2026-12-19T10:01:00.000Z'],
    ['2026-12-20T10:00:00-23:59', '2026-12-21T09:59:00.000Z'],
  ])('takes %s, an offset the database cannot read, as %s', async (writtenAt, instant) => {
    const note = await noteOf(await post({ body: 'far offset', writtenAt }));
    expect(dbTimestampToMillis(note.createdAt)).toBe(dbTimestampToMillis(instant));
  });

  it('stores the server time for a time beyond the last four-digit year', async () => {
    const note = await noteOf(
      await post({ body: 'far ahead', writtenAt: '9999-12-31T23:00:00-23:59' }),
    );
    expect(dbTimestampToMillis(note.createdAt)).toBeLessThanOrEqual(dbTimestampToMillis(nowIso()));
  });

  it('keeps a repeat of the same key one note, and refuses the key with another time', async () => {
    const headers = { 'idempotency-key': 'note-written-at-repeat' };
    const writtenAt = fromNow({ minutes: -5 });
    const body = { body: 'sent twice', writtenAt };
    const first = await noteOf(await post(body, headers));
    expect(await noteOf(await post(body, headers))).toEqual(first);
    const other = { ...body, writtenAt: fromNow({ minutes: -4 }) };
    expect((await post(other, headers)).status).toBe(422);
    expect((await stored()).filter((b) => b === '<p>sent twice</p>')).toHaveLength(1);
  });
});
