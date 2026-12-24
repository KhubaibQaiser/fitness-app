import { readFileSync } from 'node:fs';
import path from 'node:path';
import { DrizzleQueryError } from 'drizzle-orm';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { type Db } from '@gymos/db';
import { tenantManifestSchema } from '@gymos/modules/tenancy';
import { buildApp } from '../src/app';

const { runNightly } = vi.hoisted(() => ({ runNightly: vi.fn() }));
vi.mock('@gymos/modules/maintenance', () => ({ runNightly }));

const manifest = tenantManifestSchema.parse(
  JSON.parse(
    readFileSync(path.resolve(import.meta.dirname, '../../../infra/tenants/pilot.json'), 'utf8'),
  ),
);
const SECRET = 'cron-secret-at-least-16-chars';

const app = (cronSecret?: string) =>
  buildApp({
    db: {} as unknown as Db,
    manifest,
    env: {
      JWT_ACCESS_SECRET: 'a-test-jwt-access-secret-that-is-long-enough',
      AI_MODE: 'fallback',
      TENANT_TIMEZONE: 'Asia/Karachi',
      ...(cronSecret === undefined ? {} : { CRON_SECRET: cronSecret }),
    },
  });

const call = (a: ReturnType<typeof app>, authorization?: string) =>
  a.request('/internal/cron/nightly', {
    ...(authorization === undefined ? {} : { headers: { authorization } }),
  });

describe('GET /internal/cron/nightly', () => {
  beforeEach(() => runNightly.mockReset());

  it('is 404 and runs nothing when CRON_SECRET is unset', async () => {
    const res = await call(app(), `Bearer ${SECRET}`);
    expect(res.status).toBe(404);
    expect(runNightly).not.toHaveBeenCalled();
  });

  it('is 401 and runs nothing for a missing or wrong secret', async () => {
    const a = app(SECRET);
    expect((await call(a)).status).toBe(401);
    expect((await call(a, 'Bearer nope')).status).toBe(401);
    expect(runNightly).not.toHaveBeenCalled();
  });

  it('runs the jobs for a valid secret and returns 200', async () => {
    runNightly.mockResolvedValue([{ job: 'cleanup', ok: true }]);
    const res = await call(app(SECRET), `Bearer ${SECRET}`);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ results: [{ job: 'cleanup', ok: true }] });
    expect(runNightly).toHaveBeenCalledWith(expect.anything(), 'Asia/Karachi');
  });

  it('returns 500 with each job, and names and codes for a failed one', async () => {
    const cause = Object.assign(new Error('deadlock'), { name: 'PostgresError', code: '40P01' });
    runNightly.mockResolvedValue([
      {
        job: 'checkins-roll',
        ok: false,
        error: new DrizzleQueryError(
          'update "check_ins" set "status" = $1',
          ['stored value'],
          cause,
        ),
      },
      { job: 'cleanup', ok: true },
    ]);
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const res = await call(app(SECRET), `Bearer ${SECRET}`);
    const errors = [{ name: 'DrizzleQueryError' }, { name: 'PostgresError', code: '40P01' }];
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({
      results: [
        { job: 'checkins-roll', ok: false, errors },
        { job: 'cleanup', ok: true },
      ],
    });
    expect(log.mock.calls).toHaveLength(1);
    expect(JSON.parse(String(log.mock.calls[0]?.[0]))).toMatchObject({
      source: 'cron',
      job: 'checkins-roll',
      requestId: res.headers.get('x-request-id'),
      method: 'GET',
      route: '/internal/cron/nightly',
      status: 500,
      errors: [{ ...errors[0], query: 'update "check_ins" set "status" = $1' }, errors[1]],
    });
    log.mockRestore();
  });
});
