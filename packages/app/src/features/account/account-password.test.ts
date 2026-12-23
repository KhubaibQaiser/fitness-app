import { describe, expect, it } from 'vitest';
import { ApiError } from '@gymos/contracts';
import {
  PASSWORD_COPY,
  PASSWORD_OFFLINE,
  passwordFailure,
  passwordProblems,
  passwordReducer,
  passwordStart,
  type PasswordAction,
} from './account-password';

const run = (...actions: PasswordAction[]) => actions.reduce(passwordReducer, passwordStart);
const failed = (error: unknown) =>
  run({ type: 'send' }, { type: 'failed', outcome: passwordFailure(error) });

describe('the change-password form checks what was typed (Account 5.17)', () => {
  it.each([
    ['', 'another-password', { currentPassword: PASSWORD_COPY.currentEmpty }],
    ['current-password', '1234567', { newPassword: PASSWORD_COPY.newShort }],
    ['current-password', 'x'.repeat(201), { newPassword: PASSWORD_COPY.newLong }],
    ['current-password', 'current-password', { newPassword: PASSWORD_COPY.newSame }],
    ['', '', { currentPassword: PASSWORD_COPY.currentEmpty, newPassword: PASSWORD_COPY.newShort }],
    ['current-password', '12345678', {}],
    ['current-password', 'x'.repeat(200), {}],
  ])('current %j, new %j', (currentPassword, newPassword, problems) => {
    expect(passwordProblems({ currentPassword, newPassword })).toEqual(problems);
  });

  it('says how many problems there are, then each one', () => {
    const errors = passwordProblems({ currentPassword: '', newPassword: '' });
    const state = run({ type: 'failed', outcome: { kind: 'fields', errors, wrongCurrent: false } });
    expect(state.say).toBe('2 problems. Enter your current password. Use at least 8 characters.');
    expect(state.shakes).toBe(0);
  });
});

describe('the change-password form after an answer (Account 5.17)', () => {
  it('a wrong current password: under its well, with one shake', () => {
    const state = failed(new ApiError(422, 'WRONG_CURRENT_PASSWORD', 'Incorrect'));
    expect(state).toMatchObject({
      errors: { currentPassword: "That isn't your current password." },
      notice: null,
      shakes: 1,
      phase: 'idle',
    });
  });

  it('too many attempts: the clock notice', () => {
    expect(failed(new ApiError(429, 'RATE_LIMITED', 'Slow down')).notice).toEqual({
      icon: 'clock',
      text: 'Too many attempts. Try again in a few minutes.',
    });
  });

  it('no connection: "Try again" until a field is edited', () => {
    const offline = run({ type: 'failed', outcome: PASSWORD_OFFLINE });
    expect(offline).toMatchObject({
      retry: true,
      notice: { icon: 'off', text: "Can't reach GymOS. Check your connection." },
    });
    const edited = passwordReducer(offline, { type: 'edit', field: 'newPassword', value: 'a' });
    expect(edited.retry).toBe(false);
  });

  it.each([
    [
      'a server error',
      new ApiError(500, 'INTERNAL', 'Oops', undefined, 'req-1'),
      'Reference: req-1',
    ],
    ['a gateway error', new ApiError(504, 'UNKNOWN', 'Gateway timeout'), undefined],
    ['a lost answer', new TypeError('Failed to fetch'), undefined],
    ['no answer in time', new DOMException('timed out', 'TimeoutError'), undefined],
    ['an ended session', new ApiError(401, 'AUTH_REQUIRED', 'Sign in'), undefined],
  ])(
    '%s: the change may be saved, so it says to use the new password',
    (_name, error, reference) => {
      const { notice, retry } = failed(error);
      expect(notice?.text).toBe(
        "We couldn't confirm the change. It may have been saved, so if you're signed out, try your new password first.",
      );
      expect(notice?.reference).toBe(reference);
      expect(retry).toBe(false);
    },
  );

  it.each([
    [409, 'NO_PASSWORD', PASSWORD_COPY.noPassword],
    [403, 'CROSS_SITE_BLOCKED', 'GymOS is having trouble. Try again in a minute.'],
  ])('%i %s shows a notice', (status, code, text) => {
    expect(failed(new ApiError(status, code, 'x')).notice).toMatchObject({ icon: 'warn', text });
  });

  it('waiting and success speak, and a new send clears the last answer', () => {
    const again = passwordReducer(failed(new TypeError('Failed to fetch')), { type: 'send' });
    expect(again).toMatchObject({ phase: 'waiting', notice: null, say: 'Changing your password.' });
    expect(passwordReducer(again, { type: 'changed' })).toMatchObject({
      phase: 'success',
      say: 'Password changed. Other devices were signed out.',
    });
  });

  it('forgets what was typed on reset', () => {
    const typed = run({ type: 'edit', field: 'currentPassword', value: 'secret-value' });
    expect(passwordReducer(typed, { type: 'reset' })).toEqual(passwordStart);
  });
});
