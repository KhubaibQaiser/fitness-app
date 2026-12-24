import { DrizzleQueryError } from 'drizzle-orm';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { logApiError, type ApiErrorFields } from '../src/log-api-error';

const PERSONAL = ['Zubaida', 'zubaida@example.com', '+92 300 0000000'];
const HOSTILE = `bad input for ${PERSONAL.join(' ')}\n    at Zubaida (${PERSONAL[1]}:1:1)`;

const lineFor = (error: unknown, fields: ApiErrorFields = { source: 'request' }) => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
  logApiError(error, fields);
  expect(log.mock.calls).toHaveLength(1);
  expect(log.mock.calls[0]).toHaveLength(1);
  const line = String(log.mock.calls[0]?.[0]);
  log.mockRestore();
  return line;
};

afterEach(() => {
  vi.restoreAllMocks();
});

describe('logApiError', () => {
  it('writes one line of JSON with the fields and the error kind', () => {
    const fields: ApiErrorFields = {
      source: 'request',
      requestId: 'abc',
      method: 'POST',
      route: '/v1/clients',
      status: 500,
    };
    const line = lineFor(new TypeError('boom'), fields);
    expect(line).not.toContain('\n');
    expect(JSON.parse(line)).toEqual({
      level: 'error',
      event: 'api_error',
      ...fields,
      errors: [{ name: 'TypeError', stack: expect.any(Array) as string[] }],
    });
  });

  it('keeps where the error was thrown', () => {
    const { errors } = JSON.parse(lineFor(new TypeError('boom'))) as {
      errors: { stack: string[] }[];
    };
    expect(errors[0]?.stack[0]).toMatch(/^at .*log-api-error\.test\.ts:\d+:\d+/);
  });

  it('still writes its fields when the error cannot be read', () => {
    const error = Object.defineProperty(new Error(HOSTILE), 'cause', {
      get: () => {
        throw new Error(HOSTILE);
      },
    });
    const fields: ApiErrorFields = { source: 'request', requestId: 'abc', status: 500 };
    expect(JSON.parse(lineFor(error, fields))).toEqual({
      level: 'error',
      event: 'api_error',
      ...fields,
      errors: [{ name: 'unreadable' }],
    });
  });

  it('keeps at most 10 errors of a chain and 2,000 characters of a query', () => {
    let error: Error = new DrizzleQueryError('x'.repeat(5000), []);
    for (let i = 0; i < 20; i += 1) error = new Error('outer', { cause: error });
    const deep = JSON.parse(lineFor(error)) as { errors: unknown[] };
    expect(deep.errors).toHaveLength(10);
    const long = JSON.parse(lineFor(new DrizzleQueryError('x'.repeat(5000), []))) as {
      errors: { query: string }[];
    };
    expect(long.errors[0]?.query).toBe('x'.repeat(2000));
  });

  it.each([
    ['its message', () => new Error(HOSTILE)],
    ['its cause', () => new Error('start', { cause: new SyntaxError(HOSTILE) })],
    ['a grouped error', () => new AggregateError([new Error(HOSTILE)], HOSTILE)],
    ['a cause that is text', () => new Error('start', { cause: HOSTILE })],
    ['a thrown text', () => HOSTILE],
    [
      'what it carries',
      () =>
        Object.assign(new Error('start'), {
          detail: HOSTILE,
          request: { headers: { cookie: PERSONAL[1] }, body: PERSONAL },
        }),
    ],
    [
      'a query’s values',
      () =>
        new DrizzleQueryError(
          'insert into "clients" values ($1)',
          [...PERSONAL],
          new Error(HOSTILE),
        ),
    ],
    [
      'a message changed after it was thrown',
      () => {
        const error = new Error(HOSTILE);
        expect(error.stack).toContain(PERSONAL[0]);
        error.message = 'changed';
        return error;
      },
    ],
  ])('leaves out personal data in %s', (_, make) => {
    const line = lineFor(make());
    for (const value of PERSONAL) expect(line).not.toContain(value);
  });
});
