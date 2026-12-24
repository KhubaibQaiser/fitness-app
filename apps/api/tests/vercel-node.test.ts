import { createServer, request } from 'node:http';
import { type AddressInfo } from 'node:net';
import { DrizzleQueryError } from 'drizzle-orm';
import { afterEach, expect, it, vi } from 'vitest';
import { ZodError } from 'zod';
import { loadEnv } from '../src/env';
import { StartError } from '../src/start-error';

const { GET } = vi.hoisted(() => ({ GET: vi.fn<(request: Request) => Promise<Response>>() }));
vi.mock('../src/vercel', () => ({ GET }));

const { default: listener } = await import('../src/vercel-node');

afterEach(() => {
  vi.clearAllMocks();
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

type Line = {
  source: string;
  status: number;
  note?: string;
  settings?: string[];
  errors: unknown[];
};

const serve = async <T>(use: (port: number) => Promise<T>): Promise<T> => {
  const server = createServer((req, res) => void listener(req, res));
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    return await use((server.address() as AddressInfo).port);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
};

const answerTo = async (error: Error) => {
  GET.mockRejectedValue(error);
  const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
  return serve(async (port) => {
    const res = await fetch(`http://127.0.0.1:${port}/health/live`);
    expect(log.mock.calls).toHaveLength(1);
    const logged = JSON.parse(String(log.mock.calls[0]?.[0])) as Line;
    return { status: res.status, body: await res.text(), logged };
  });
};

const failedStart = (cause: unknown) => answerTo(new StartError(cause));

const thrownBy = (run: () => unknown): unknown => {
  try {
    run();
  } catch (error) {
    return error;
  }
  throw new Error('nothing was thrown');
};

it('logs a failed start with a database error by name and code', async () => {
  const cause = Object.assign(new Error('duplicate'), { name: 'PostgresError', code: '23505' });
  const { status, body, logged } = await failedStart(
    new DrizzleQueryError('insert into "org" values ($1)', ['typed value'], cause),
  );
  expect(status).toBe(500);
  expect(body).toBe('Internal Server Error');
  expect(logged.source).toBe('start');
  expect(logged.errors).toMatchObject([
    { name: 'DrizzleQueryError', query: 'insert into "org" values ($1)' },
    { name: 'PostgresError', code: '23505' },
  ]);
});

it('logs a failed start with a connection error by name and code', async () => {
  const error = Object.assign(new TypeError('Invalid URL'), { code: 'ERR_INVALID_URL' });
  expect((await failedStart(error)).logged.errors).toMatchObject([
    { name: 'TypeError', code: 'ERR_INVALID_URL' },
  ]);
});

it('names the missing settings of a failed start, never their values', async () => {
  const error = thrownBy(() =>
    loadEnv({
      NODE_ENV: 'production',
      DATABASE_URL: 'postgres://user:secret-value@db.example.com/app',
      JWT_ACCESS_SECRET: 'short-secret-value',
    }),
  );
  const { logged } = await failedStart(error);
  expect(logged.settings).toEqual(['JWT_ACCESS_SECRET', 'TENANT_MANIFEST_PATH']);
  expect(JSON.stringify(logged)).not.toContain('secret-value');
});

it('names a setting that only production needs', async () => {
  const error = thrownBy(() =>
    loadEnv({
      NODE_ENV: 'production',
      DATABASE_URL: 'postgres://db.example.com/app',
      JWT_ACCESS_SECRET: 'a-test-jwt-access-secret-that-is-long-enough',
      TENANT_MANIFEST_PATH: 'pilot.json',
      RESEND_API_KEY: 're_test',
      TURNSTILE_SITE_KEY: '1x00000000000000000000AA',
      TURNSTILE_SECRET_KEY: '1x0000000000000000000000000000000AA',
      EMAIL_FROM: 'GymOS <mail@example.com>',
      WEB_ORIGIN: 'https://web.example.com',
    }),
  );
  expect((await failedStart(error)).logged.settings).toEqual(['OTP_PEPPER']);
});

it('lists each setting once and only by name', async () => {
  const error = new ZodError(
    [['EMAIL_FROM'], ['EMAIL_FROM', 'domain'], [], [0], ['PORT']].map((path) => ({
      code: 'custom',
      path,
      message: 'wrong',
    })),
  );
  expect((await failedStart(error)).logged.settings).toEqual(['EMAIL_FROM', 'PORT']);
});

it.each([
  ['postgres://user:pass@db.example.com/app', 'DATABASE_URL is a valid URL'],
  ['not an address', 'DATABASE_URL is not a valid URL'],
  ['', 'DATABASE_URL is not set'],
])('says only whether the address can be read', async (value, expected) => {
  vi.stubEnv('DATABASE_URL', value);
  const { logged } = await failedStart(new Error('start'));
  expect(logged).toMatchObject({ source: 'start', status: 500, note: expected });
});

it('does not call a failure after the start a failed start', async () => {
  const { status, logged } = await answerTo(new Error('later'));
  expect(status).toBe(500);
  expect(logged).toMatchObject({ source: 'outside_app', status: 500 });
  expect(logged.note).toBeUndefined();
});

it('answers a request it cannot read with 400 and logs no server error', async () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
  const res = await serve(
    (port) =>
      new Promise<{ status: number; type: string; body: string }>((resolve, reject) => {
        request({ host: '127.0.0.1', port, path: '/', headers: { host: 'not a host' } }, (got) => {
          let body = '';
          got.on('data', (chunk: Buffer) => (body += chunk.toString()));
          got.on('end', () =>
            resolve({
              status: got.statusCode ?? 0,
              type: got.headers['content-type'] ?? '',
              body,
            }),
          );
        })
          .on('error', reject)
          .end();
      }),
  );
  expect(res.status).toBe(400);
  expect(res.type).toBe('application/problem+json');
  expect(JSON.parse(res.body)).toEqual({
    type: 'https://gymos.app/problems/bad-request',
    title: 'The request could not be read',
    status: 400,
    code: 'BAD_REQUEST',
  });
  expect(GET).not.toHaveBeenCalled();
  expect(log).not.toHaveBeenCalled();
});
