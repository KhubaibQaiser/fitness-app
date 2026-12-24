import { createServer } from 'node:http';
import { type AddressInfo } from 'node:net';
import { DrizzleQueryError } from 'drizzle-orm';
import { afterEach, expect, it, vi } from 'vitest';

const { GET } = vi.hoisted(() => ({ GET: vi.fn<(request: Request) => Promise<Response>>() }));
vi.mock('../src/vercel', () => ({ GET }));

const { default: listener } = await import('../src/vercel-node');

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

const answerTo = async (error: Error) => {
  GET.mockRejectedValue(error);
  const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
  const server = createServer((req, res) => void listener(req, res));
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    const { port } = server.address() as AddressInfo;
    const res = await fetch(`http://127.0.0.1:${port}/health/live`);
    expect(log.mock.calls).toHaveLength(1);
    const logged = JSON.parse(String(log.mock.calls[0]?.[0])) as {
      source: string;
      note: string;
      errors: unknown[];
    };
    return { status: res.status, body: await res.text(), logged };
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
};

it('logs a failed start with a database error by name and code', async () => {
  const cause = Object.assign(new Error('duplicate'), { name: 'PostgresError', code: '23505' });
  const { status, body, logged } = await answerTo(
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
  expect((await answerTo(error)).logged.errors).toMatchObject([
    { name: 'TypeError', code: 'ERR_INVALID_URL' },
  ]);
});

it('logs any other failed start by its kind, without the message', async () => {
  const { logged } = await answerTo(new Error('TENANT_MANIFEST_PATH is not set'));
  expect(logged.errors).toMatchObject([{ name: 'Error' }]);
  expect(JSON.stringify(logged)).not.toContain('TENANT_MANIFEST_PATH');
});

it.each([
  ['postgres://user:pass@db.example.com/app', 'DATABASE_URL is a valid URL'],
  ['not an address', 'DATABASE_URL is not a valid URL'],
  ['', 'DATABASE_URL is not set'],
])('says only whether the address can be read', async (value, expected) => {
  vi.stubEnv('DATABASE_URL', value);
  expect((await answerTo(new Error('start'))).logged.note).toBe(expected);
});
