import { describe, expect, it } from 'vitest';
import { ApiError } from '@gymos/contracts';
import { lostSaveCause } from './lost-save';

describe('why nobody knows whether a save landed (O587)', () => {
  it.each([
    ['a dropped connection', new TypeError('Failed to fetch'), "The server didn't answer."],
    ['a time-out', new DOMException('x', 'TimeoutError'), "The server didn't answer."],
    ['a 502', new ApiError(502, 'UNKNOWN', 'x'), "The server didn't answer."],
    ['a 504', new ApiError(504, 'UNKNOWN', 'x'), "The server didn't answer."],
    ['a 500', new ApiError(500, 'INTERNAL', 'x'), 'Something went wrong on the server.'],
    ['a 503', new ApiError(503, 'UNAVAILABLE', 'x'), 'Something went wrong on the server.'],
    [
      'a save that is already saved',
      new ApiError(409, 'ALREADY_SAVED', 'x'),
      'Something went wrong on the server.',
    ],
    [
      'a key used before',
      new ApiError(422, 'IDEMPOTENCY_CONFLICT', 'x'),
      'Something went wrong on the server.',
    ],
    [
      "a key used before, in today's API",
      new ApiError(409, 'IDEMPOTENCY_CONFLICT', 'x'),
      'Something went wrong on the server.',
    ],
    ['a 429', new ApiError(429, 'TOO_MANY', 'x'), null],
    ['a 422', new ApiError(422, 'VALIDATION_FAILED', 'x'), null],
  ])('%s', (_name, error, cause) => {
    expect(lostSaveCause(error)).toBe(cause);
  });
});
