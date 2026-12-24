import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '@gymos/contracts';
import { authDocRow, authDocRows } from './auth-doc.test-util';
import { describeAuthFailure, type AuthOp } from './auth-outcomes';

vi.spyOn(console, 'warn').mockImplementation(() => undefined);
const api = (status: number, code: string, requestId?: string, retryAfterSeconds?: number) =>
  new ApiError(status, code, 'title', undefined, requestId, retryAfterSeconds);
const states = authDocRows('## 6. States', '**Not drawn by the prototype');
const ruled = authDocRows('**Their words and places (ruled, O200)**', '### 10.4');
const CODE_OPS: AuthOp[] = ['signupConfirm', 'reset'];

describe('sign in (doc 6 and 10.2)', () => {
  it('401 is the wrong-credentials sentence on the password, with the shake', () => {
    const out = describeAuthFailure('signin', api(401, 'INVALID_CREDENTIALS'));
    expect(out).toEqual({
      kind: 'field',
      field: 'password',
      message: 'Email or password is incorrect.',
      shake: true,
    });
    expect(authDocRow(states, 'Wrong credentials')[3]).toContain(
      `"${out.kind === 'field' ? out.message : ''}"`,
    );
  });
  it('429 RATE_LIMITED is the rate-limit notice with the clock', () => {
    const out = describeAuthFailure('signin', api(429, 'RATE_LIMITED'));
    expect(out).toEqual({
      kind: 'notice',
      notice: { icon: 'clock', text: 'Too many sign-in attempts. Try again in a few minutes.' },
      retry: false,
    });
    expect(authDocRow(states, 'Rate-limited')[3]).toContain(
      '"Too many sign-in attempts. Try again in a few minutes."',
    );
  });
  describe('ACCOUNT_LOCKED is the locked-out notice with the lock (doc 6 state 9, 10.4)', () => {
    const locked = (seconds?: number) =>
      describeAuthFailure('signin', api(429, 'ACCOUNT_LOCKED', undefined, seconds));
    const lockedText = (seconds?: number) => {
      const out = locked(seconds);
      if (out.kind !== 'notice') throw new Error('not a notice');
      expect(out.notice.icon).toBe('lock');
      expect(out.retry).toBe(false);
      return out.notice.text;
    };
    it('reads the doc sentence at its own 15 minutes', () => {
      const row = authDocRow(states, 'Locked out');
      expect(row[3]).toContain(`"${lockedText(900)}"`);
      expect(row[3]).toContain('`lock`');
    });
    it.each([
      [900, '15 minutes'],
      [120, '2 minutes'],
      [61, '2 minutes'],
      [60, '1 minute'],
      [59, '1 minute'],
      [1, '1 minute'],
      [901, '16 minutes'],
    ])('a wait of %i s says "in %s"', (seconds, words) => {
      expect(lockedText(seconds)).toBe(
        `Sign-in is paused for this account after too many attempts. Try again in ${words}, or reset your password.`,
      );
    });
    it('says "in a few minutes" when the answer carries no usable wait', () => {
      const text =
        'Sign-in is paused for this account after too many attempts. Try again in a few minutes, or reset your password.';
      expect(lockedText(undefined)).toBe(text);
      expect(lockedText(0)).toBe(text);
    });
    it('only sign in maps it: another call keeps its own 429 notice', () => {
      expect(describeAuthFailure('forgot', api(429, 'ACCOUNT_LOCKED', undefined, 60))).toEqual(
        describeAuthFailure('forgot', api(429, 'RATE_LIMITED')),
      );
    });
  });
  it('5xx is the trouble notice with the request reference on its own line', () => {
    expect(describeAuthFailure('signin', api(503, 'UNAVAILABLE', ' req_1 '))).toEqual({
      kind: 'notice',
      notice: {
        icon: 'warn',
        text: 'GymOS is having trouble. Try again in a minute.',
        reference: 'Reference: req_1',
      },
      retry: false,
    });
    expect(authDocRow(states, 'Server trouble')[3]).toContain(
      '"GymOS is having trouble. Try again in a minute."',
    );
  });
  it.each([
    new TypeError('Failed to fetch'),
    new Error('fetch failed: offline'),
    new DOMException('timed out', 'TimeoutError'),
  ])('no answer is the off notice, and the button reads "Try again"', (error) => {
    expect(describeAuthFailure('signin', error)).toEqual({
      kind: 'notice',
      notice: { icon: 'off', text: "Can't reach GymOS. Check your connection." },
      retry: true,
    });
  });
  it('no answer on another form shows the same notice without the retry words (5.7)', () => {
    expect(describeAuthFailure('forgot', new TypeError('Network request failed'))).toMatchObject({
      kind: 'notice',
      retry: false,
    });
  });
});

describe('the outcomes the prototype does not draw (doc 10.3, O200)', () => {
  const words = (outcome: string) => /"([^"]+)"/.exec(authDocRow(ruled, outcome)[2] ?? '')?.[1];
  it('sign-up start: the two duplicates, the phone and the join code, each under its field', () => {
    expect(describeAuthFailure('signupStart', api(409, 'EMAIL_TAKEN'))).toEqual({
      kind: 'field',
      field: 'email',
      message: 'An account with this email already exists.',
      shake: false,
    });
    expect(describeAuthFailure('signupStart', api(409, 'PHONE_TAKEN'))).toEqual({
      kind: 'field',
      field: 'phone',
      message: 'An account with this phone already exists.',
      shake: false,
    });
    expect(authDocRow(states, 'Duplicate email')[3]).toContain(
      '"An account with this email already exists."',
    );
    expect(authDocRow(states, 'Duplicate phone')[3]).toContain(
      '"An account with this phone already exists."',
    );
    expect(describeAuthFailure('signupStart', api(400, 'INVALID_PHONE'))).toEqual({
      kind: 'field',
      field: 'phone',
      message: words('`INVALID_PHONE`'),
      shake: false,
    });
    expect(describeAuthFailure('signupStart', api(400, 'INVALID_JOIN_CODE'))).toEqual({
      kind: 'field',
      field: 'joinCode',
      message: words('`INVALID_JOIN_CODE`'),
      shake: false,
    });
  });
  it.each(CODE_OPS)('%s: the split code sentences (10.4), only a wrong code shakes', (op) => {
    expect(describeAuthFailure(op, api(401, 'OTP_INVALID'))).toEqual({
      kind: 'field',
      field: 'code',
      message: "That code doesn't match. Check it and try again.",
      shake: true,
    });
    expect(describeAuthFailure(op, api(401, 'OTP_EXPIRED'))).toEqual({
      kind: 'field',
      field: 'code',
      message: 'That code has expired. Send a new one.',
      shake: false,
    });
    expect(authDocRow(states, 'Create account', 'Code wrong')[3]).toContain(
      `"That code doesn't match. Check it and try again."`,
    );
    expect(authDocRow(states, 'Create account', 'Code expired')[3]).toContain(
      '"That code has expired. Send a new one."',
    );
    expect(describeAuthFailure(op, api(401, 'OTP_LOCKED'))).toMatchObject({
      field: 'code',
      message: words('`OTP_LOCKED`'),
      shake: false,
    });
    expect(describeAuthFailure(op, api(401, 'OTP_NOT_FOUND'))).toMatchObject({
      field: 'code',
      message: words('`OTP_NOT_FOUND`'),
    });
  });
  it('reset never says whether an account exists', () => {
    expect(describeAuthFailure('reset', api(404, 'USER_NOT_FOUND'))).toEqual(
      describeAuthFailure('reset', api(401, 'OTP_INVALID')),
    );
    expect(words('`USER_NOT_FOUND` at reset')).toBe(
      "That code doesn't match. Check it and try again.",
    );
  });
  it('a duplicate found at confirm goes back to the details with that field’s sentence', () => {
    expect(describeAuthFailure('signupConfirm', api(409, 'PHONE_TAKEN'))).toEqual({
      kind: 'details',
      field: 'phone',
      message: 'An account with this phone already exists.',
    });
    expect(describeAuthFailure('signupConfirm', api(409, 'EMAIL_TAKEN'))).toMatchObject({
      kind: 'details',
      field: 'email',
    });
  });
  it.each<AuthOp>([
    'signupStart',
    'signupConfirm',
    'signupResend',
    'forgot',
    'reset',
    'resetResend',
  ])('%s: a 429 is the clock notice', (op) => {
    expect(describeAuthFailure(op, api(429, 'RATE_LIMITED'))).toEqual({
      kind: 'notice',
      notice: { icon: 'clock', text: words('429 at sign-up') },
      retry: false,
    });
  });
  it.each<AuthOp>(['signupResend', 'resetResend'])(
    '%s: any other failure says a new code could not be sent',
    (op) => {
      expect(describeAuthFailure(op, api(500, 'X', 'r'))).toMatchObject({
        notice: { text: words('A failed resend') },
      });
      expect(describeAuthFailure(op, new TypeError('Load failed'))).toMatchObject({
        notice: { icon: 'off' },
      });
    },
  );
  it('a 422 or a bad payload says the form was not accepted; anything else is the trouble notice', () => {
    for (const error of [api(422, 'VALIDATION_FAILED'), api(400, 'INVALID_PAYLOAD')])
      expect(describeAuthFailure('signin', error)).toMatchObject({
        notice: { text: words('422 `VALIDATION_FAILED`') },
      });
    expect(describeAuthFailure('forgot', api(418, 'TEAPOT', 'r9'))).toEqual({
      kind: 'notice',
      notice: { icon: 'warn', text: words('Any other error'), reference: 'Reference: r9' },
      retry: false,
    });
    expect(describeAuthFailure('reset', new Error('boom'))).toMatchObject({
      notice: { icon: 'warn' },
    });
  });
  it('only a failed fetch is "no answer": a fault of the app is the trouble notice, never "Can\u2019t reach GymOS" (item 7)', () => {
    for (const message of [
      'Failed to fetch',
      'Load failed',
      'NetworkError when attempting to fetch resource.',
      'Network request failed',
      'Network request timed out',
      'network error',
      'The network connection was lost.',
      'The Internet connection appears to be offline.',
    ])
      expect(describeAuthFailure('signin', new TypeError(message))).toMatchObject({
        notice: { icon: 'off' },
      });
    expect(describeAuthFailure('signin', new TypeError('result.me is undefined'))).toEqual({
      kind: 'notice',
      notice: { icon: 'warn', text: 'GymOS is having trouble. Try again in a minute.' },
      retry: false,
    });
  });
  it('logs the operation, status and code, never what was typed', () => {
    describeAuthFailure('signin', api(401, 'INVALID_CREDENTIALS'));
    expect(console.warn).toHaveBeenLastCalledWith(
      '[auth.signin] failed',
      expect.objectContaining({
        operation: 'auth.signin',
        status: 401,
        code: 'INVALID_CREDENTIALS',
      }),
    );
  });
});
