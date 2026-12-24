import { describe, expect, it } from 'vitest';
import { ApiError } from '@gymos/contracts';
import { shouldRetryQuery } from './retry-query';

describe('the app-wide query retry rule', () => {
  it.each([401, 403, 404, 422])(
    'never retries a %s: the same request gets the same answer',
    (status) => {
      expect(shouldRetryQuery(0, { status })).toBe(false);
    },
  );

  it.each([500, 503, undefined])('retries a failure with status %s twice, then stops', (status) => {
    const error = status === undefined ? new TypeError('Failed to fetch') : { status };
    expect([0, 1, 2].map((n) => shouldRetryQuery(n, error))).toEqual([true, true, false]);
  });

  it('never retries a read that ran out of time: the coach has waited 30 seconds already', () => {
    expect(shouldRetryQuery(0, new DOMException('timed out', 'TimeoutError'))).toBe(false);
  });

  it('never retries a read the database stopped: the same heavy read would run again (O597)', () => {
    const stopped = new ApiError(503, 'DATABASE_TIMEOUT', 'This took too long. Try again');
    expect(shouldRetryQuery(0, stopped)).toBe(false);
  });

  it('retries a read that was cancelled like any other network error', () => {
    expect(shouldRetryQuery(0, new DOMException('cancelled', 'AbortError'))).toBe(true);
  });
});
