import { DrizzleQueryError } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';
import { errorForLog } from './error-log';

const driverError = () =>
  Object.assign(new Error('duplicate key: (email)=(someone@example.com)'), {
    severity: 'ERROR',
    code: '23505',
  });

const invalidAddress = (): unknown => {
  try {
    return new URL('not an address');
  } catch (error) {
    return error;
  }
};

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

  it('keeps names and codes only for a connection error', () => {
    expect(errorForLog(invalidAddress())).toEqual({
      errors: [{ name: 'TypeError', code: 'ERR_INVALID_URL' }],
    });
    expect(errorForLog(new Error('start', { cause: invalidAddress() }))).toEqual({
      errors: [{ name: 'Error' }, { name: 'TypeError', code: 'ERR_INVALID_URL' }],
    });
  });

  it('keeps names and codes only for a host lookup error', () => {
    const error = Object.assign(new Error('getaddrinfo ENOTFOUND db.example.com'), {
      code: 'ENOTFOUND',
      hostname: 'db.example.com',
    });
    expect(errorForLog(error)).toEqual({ errors: [{ name: 'Error', code: 'ENOTFOUND' }] });
  });

  it('keeps names and codes only for a socket connection error', () => {
    const address = '/example/.s.PGSQL.5432';
    const error = Object.assign(new Error(`connect ENOENT ${address}`), {
      code: 'ENOENT',
      address,
    });
    expect(errorForLog(error)).toEqual({ errors: [{ name: 'Error', code: 'ENOENT' }] });
  });

  it('names the query, table, rule and routine of a database error, and never its values', () => {
    const cause = Object.assign(driverError(), {
      table_name: 'users',
      constraint_name: 'users_email_unique',
      routine: '_bt_check_unique',
      detail: 'Key (email)=(someone@example.com) already exists.',
    });
    expect(errorForLog(new DrizzleQueryError('select $1', ['x'], cause))).toEqual({
      errors: [
        { name: 'DrizzleQueryError', query: 'select $1' },
        {
          name: 'Error',
          code: '23505',
          table_name: 'users',
          constraint_name: 'users_email_unique',
          routine: '_bt_check_unique',
        },
      ],
    });
  });

  it('names every error inside a group of errors', () => {
    const group = new AggregateError([invalidAddress(), new Error('b', { cause: driverError() })]);
    const inside = [
      { name: 'TypeError', code: 'ERR_INVALID_URL' },
      { name: 'Error' },
      { name: 'Error', code: '23505' },
    ];
    expect(errorForLog(group)).toEqual({ errors: [{ name: 'AggregateError' }, ...inside] });
    expect(errorForLog(new Error('start', { cause: group }))).toEqual({
      errors: [{ name: 'Error' }, { name: 'AggregateError' }, ...inside],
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
