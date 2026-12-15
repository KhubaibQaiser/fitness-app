import { describe, expect, it } from 'vitest';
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
});
