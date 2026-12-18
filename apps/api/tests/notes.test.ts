import { readFileSync } from 'node:fs';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import { beforeAll, describe, expect, it } from 'vitest';
import { TOKEN_TRANSPORT_BODY, TOKEN_TRANSPORT_HEADER } from '@gymos/core';
import { schema as s, seed, type Db } from '@gymos/db';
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

const post = (body: unknown) =>
  app.request(`/v1/clients/${clientId}/notes`, {
    method: 'POST',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });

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
    'a\u0000b',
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
