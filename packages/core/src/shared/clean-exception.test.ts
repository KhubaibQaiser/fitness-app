import { describe, expect, it } from 'vitest';
import { cleanException } from './clean-exception';

const NAME = 'Zubaida Testwala';
const PERSONAL = [NAME, 'zubaida@example.com', '+92 300 0000000', '7b0c1d2e-client', 'tok_123'];
const TEXT = PERSONAL.join(' ');

const frame = (extra: Record<string, unknown>) => ({
  platform: 'node:javascript',
  function: 'buildPlan',
  module: 'plan',
  filename: '/var/task/index.mjs',
  lineno: 210,
  colno: 4,
  in_app: true,
  chunk_id: 'c1',
  context_line: 'throw error;',
  pre_context: ['a'],
  post_context: ['b'],
  ...extra,
});

const cleaned = (properties: Record<string, unknown>, keep: readonly string[] = []) =>
  cleanException(properties, keep) as {
    $exception_list: {
      type: string;
      value: string;
      stacktrace?: { frames: Record<string, unknown>[] };
    }[];
  } & Record<string, unknown>;

describe('cleanException', () => {
  it('drops messages, variables, addresses and unknown keys', () => {
    const entry = {
      type: 'TypeError',
      value: TEXT,
      message: TEXT,
      mechanism: { type: 'generic', handled: true, synthetic: false, data: TEXT },
      stacktrace: { type: 'raw', frames: [frame({ vars: { name: TEXT }, abs_path: TEXT })] },
      extra: TEXT,
    };
    const result = cleaned({
      $exception_list: [entry, { ...entry, type: 'SyntaxError' }],
      $current_url: TEXT,
      $referrer: TEXT,
      $set: { email: TEXT },
      unknown: TEXT,
    });
    const sent = JSON.stringify(result);
    for (const value of PERSONAL) expect(sent).not.toContain(value);
    expect(Object.keys(result)).toEqual(['$exception_list']);
    expect(result.$exception_list[0]).toEqual({
      type: 'TypeError',
      value: 'TypeError',
      mechanism: { type: 'generic', handled: true, synthetic: false },
      stacktrace: { type: 'raw', frames: [frame({})] },
    });
    expect(result.$exception_list[1]?.value).toBe('SyntaxError');
  });

  it('keeps only the other properties it is told to keep', () => {
    expect(cleaned({ route: '/v1/clients', status: 500, other: TEXT }, ['route', 'job'])).toEqual({
      $exception_list: [],
      route: '/v1/clients',
    });
  });

  it.each(['error_code', 'table_name', 'constraint_name', 'routine'])(
    'sends %s only as one short word',
    (key) => {
      for (const value of ['P0001', 'ERR_INVALID_URL', 'exec_stmt_raise', 'a'.repeat(64)]) {
        expect(cleaned({ [key]: value }, [key])).toMatchObject({ [key]: value });
      }
      for (const value of [
        NAME,
        'a@b.example',
        '+923000000000',
        'a'.repeat(65),
        '',
        7,
        undefined,
      ]) {
        expect(cleaned({ [key]: value }, [key])).toEqual({ $exception_list: [] });
      }
    },
  );

  it.each([NAME, 'a'.repeat(65), '', undefined, 7])('calls a type such as %j Error', (type) => {
    expect(cleaned({ $exception_list: [{ type }] }).$exception_list).toEqual([
      { type: 'Error', value: 'Error' },
    ]);
  });

  it.each([
    ['https://app.example/clients/7b0c1d2e-client', 'page'],
    ['/clients/7b0c1d2e-client', 'page'],
    ['https://app.example/_next/static/chunks/a.js?dpl=7b0c1d2e', '/_next/static/chunks/a.js'],
    ['/_next/static/chunks/a.js', '/_next/static/chunks/a.js'],
    ['<anonymous>', 'page'],
  ])('shows the browser file %s as %s', (filename, shown) => {
    const result = cleaned({
      $exception_list: [
        { stacktrace: { frames: [frame({ platform: 'web:javascript', filename })] } },
      ],
    });
    expect(result.$exception_list[0]?.stacktrace?.frames[0]?.filename).toBe(shown);
  });

  it('ignores what is not shaped like an exception', () => {
    expect(cleaned({ $exception_list: TEXT }).$exception_list).toEqual([]);
    expect(
      cleaned({
        $exception_list: [
          TEXT,
          null,
          [TEXT],
          { type: 'Error', mechanism: TEXT, stacktrace: TEXT },
          { type: 'Error', stacktrace: { frames: [TEXT, { lineno: 1 }] } },
        ],
      }).$exception_list,
    ).toEqual([
      { type: 'Error', value: 'Error' },
      {
        type: 'Error',
        value: 'Error',
        stacktrace: { type: 'raw', frames: [{ lineno: 1 }] },
      },
    ]);
  });
});
