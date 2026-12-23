import { createServer } from 'node:http';
import { type AddressInfo } from 'node:net';
import { DrizzleQueryError } from 'drizzle-orm';
import { afterEach, expect, it, vi } from 'vitest';

const { GET } = vi.hoisted(() => ({ GET: vi.fn<(request: Request) => Promise<Response>>() }));
vi.mock('../src/vercel', () => ({ GET }));

const { default: listener } = await import('../src/vercel-node');

afterEach(() => vi.restoreAllMocks());

const answerTo = async (error: Error) => {
  GET.mockRejectedValue(error);
  const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
  const server = createServer((req, res) => void listener(req, res));
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    const { port } = server.address() as AddressInfo;
    const res = await fetch(`http://127.0.0.1:${port}/health/live`);
    const logged: unknown = log.mock.calls[0]?.[2];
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
  expect(logged).toEqual({
    errors: [{ name: 'DrizzleQueryError' }, { name: 'PostgresError', code: '23505' }],
  });
});

it('logs a failed start with a connection error by name and code', async () => {
  const error = Object.assign(new TypeError('Invalid URL'), { code: 'ERR_INVALID_URL' });
  expect((await answerTo(error)).logged).toEqual({
    errors: [{ name: 'TypeError', code: 'ERR_INVALID_URL' }],
  });
});

it('logs any other failed start as it is', async () => {
  const error = new Error('TENANT_MANIFEST_PATH is not set');
  expect((await answerTo(error)).logged).toBe(error);
});
