import { afterEach, describe, expect, it, vi } from 'vitest';
import { createErrorReporter } from '../src/error-reporter';
import { type ApiErrorFields } from '../src/log-api-error';

const fields: ApiErrorFields = { source: 'request', requestId: 'abc', status: 500 };

afterEach(() => {
  vi.restoreAllMocks();
});

describe('createErrorReporter', () => {
  it('hands each error and its fields to every target, in order', () => {
    const seen: unknown[][] = [];
    const target = (name: string) => (error: unknown, got: ApiErrorFields) => {
      seen.push([name, error, got]);
    };
    const error = new Error('boom');
    createErrorReporter([target('first'), target('second'), target('third')])(error, fields);
    expect(seen).toEqual([
      ['first', error, fields],
      ['second', error, fields],
      ['third', error, fields],
    ]);
  });

  it('goes on to the next target when one fails, and says which kind of failure', () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const next = vi.fn();
    const failing = () => {
      throw new TypeError('Zubaida Testwala');
    };
    createErrorReporter([failing, next])(new Error('boom'), fields);
    expect(next).toHaveBeenCalledTimes(1);
    expect(log.mock.calls).toEqual([
      [
        JSON.stringify({
          level: 'error',
          event: 'error_report_failed',
          requestId: 'abc',
          errors: [{ name: 'TypeError' }],
        }),
      ],
    ]);
  });
});
