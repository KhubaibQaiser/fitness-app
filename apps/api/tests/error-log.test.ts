import { DrizzleQueryError } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';
import { errorForLog } from '../src/error-log';

const driverError = () =>
  Object.assign(new Error('duplicate key: (email)=(someone@example.com)'), {
    severity: 'ERROR',
    code: '23505',
  });

describe('errorForLog', () => {
  it.each([
    ['a failed query', new DrizzleQueryError('select $1', ['someone@example.com'], driverError())],
    ['a driver error on its own', driverError()],
    ['either inside another error', new Error('someone@example.com', { cause: driverError() })],
  ])('keeps names and codes only for %s', (_label, error) => {
    const logged = JSON.stringify(errorForLog(error));
    expect(logged).toContain('"code":"23505"');
    expect(logged).not.toContain('someone@example.com');
  });

  it('adds the text of a failed query, which holds placeholders and no values', () => {
    const error = new DrizzleQueryError('select $1', ['someone@example.com'], driverError());
    expect(errorForLog(error)).toEqual({
      errors: [
        { name: 'DrizzleQueryError', query: 'select $1' },
        { name: 'Error', code: '23505' },
      ],
    });
  });

  it('keeps any other error whole, with its message and stack', () => {
    const error = new TypeError('x is not a function');
    expect(errorForLog(error)).toBe(error);
  });

  it('ends on an error that is its own cause', () => {
    const error = driverError();
    error.cause = error;
    expect(errorForLog(error)).toEqual({ errors: [{ name: 'Error', code: '23505' }] });
  });
});
