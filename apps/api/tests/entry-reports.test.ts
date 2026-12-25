import path from 'node:path';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

type Handler = (request: Request) => Response | Promise<Response>;

const { serve } = vi.hoisted(() => ({ serve: vi.fn<(options: { fetch: Handler }) => void>() }));
vi.mock('@hono/node-server', () => ({ serve }));
vi.mock('@gymos/db', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  createDb: () => ({ db: {}, close: () => Promise.resolve() }),
}));
vi.mock('@gymos/modules/tenancy', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  syncSingleOrgRegistryFromFile: () => Promise.resolve(),
}));

const wire = vi.fn<(url: string) => Promise<Response>>();

beforeEach(() => {
  vi.resetModules();
  serve.mockReset();
  wire.mockReset().mockImplementation(() => Promise.resolve(new Response('{"results":{}}')));
  vi.stubGlobal('fetch', wire);
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  vi.stubEnv('POSTHOG_PROJECT_TOKEN', 'phc_made_up_project_token');
  vi.stubEnv('DATABASE_URL', 'postgres://x:x@localhost:5432/x');
  vi.stubEnv('JWT_ACCESS_SECRET', 'a-test-jwt-access-secret-that-is-long-enough');
  vi.stubEnv(
    'TENANT_MANIFEST_PATH',
    path.resolve(import.meta.dirname, '../../../infra/tenants/pilot.json'),
  );
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

const onVercel = async (): Promise<Handler> => (await import('../src/vercel')).POST;

const onServer = async (): Promise<Handler> => {
  await import('../src/index');
  const options = serve.mock.calls[0]?.[0];
  if (options === undefined) throw new Error('the server did not start');
  return options.fetch;
};

it.each([
  ['vercel.ts', onVercel],
  ['index.ts', onServer],
])('a failed request through %s sends one report', async (_, start) => {
  const handle = await start();
  const res = await handle(
    new Request('https://api.example.test/v1/auth/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: 'coach@example.com', password: 'made-up-password' }),
    }),
  );
  expect(res.status).toBe(500);
  await vi.waitFor(() => expect(wire).toHaveBeenCalled());
  expect(wire).toHaveBeenCalledTimes(1);
  expect(wire.mock.calls[0]?.[0]).toMatch(/^https:\/\/eu\.i\.posthog\.com\//);
});
