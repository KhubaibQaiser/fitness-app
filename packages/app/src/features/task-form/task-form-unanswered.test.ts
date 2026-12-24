import { describe, expect, it } from 'vitest';
import { ApiError } from '@gymos/contracts';
import { mayBeSaved } from './task-form-unanswered';

const dropped = new TypeError('Failed to fetch');
const timedOut = new DOMException('The operation timed out.', 'TimeoutError');

describe('mayBeSaved', () => {
  it.each([
    ['a 500', new ApiError(500, 'INTERNAL', 'x'), true, true],
    ['a 504', new ApiError(504, 'UNKNOWN', 'x'), true, true],
    ['a 422', new ApiError(422, 'VALIDATION_FAILED', 'x'), true, false],
    ['a dropped connection', dropped, true, true],
    ['a request the browser never sent', dropped, false, false],
    ['a time-out after the connection went', timedOut, false, true],
  ])('%s', (_name, error, wasOnline, expected) => {
    expect(mayBeSaved(error, wasOnline)).toBe(expected);
  });
});
