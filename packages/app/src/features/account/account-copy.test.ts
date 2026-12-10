import { describe, expect, it } from 'vitest';
import {
  accountRoleWords,
  accountSave,
  accountSignOutError,
  accountUnitError,
  type AccountSave,
} from './account-copy';

describe('accountRoleWords (Account 5.11)', () => {
  it('says the roles in words, joined by ", "', () => {
    expect(accountRoleWords(['COACH'])).toBe('Coach');
    expect(accountRoleWords(['COACH', 'ORG_ADMIN'])).toBe('Coach, Admin');
    expect(accountRoleWords(['SUPER_ADMIN'])).toBe('Owner');
  });

  it('turns a role it does not know into words, never a code', () => {
    expect(accountRoleWords(['NEW_ROLE_KIND'])).toBe('New role kind');
  });
});

describe('accountUnitError (Account 5.13)', () => {
  it('names the unit that did not save', () => {
    expect(accountUnitError('weight')).toBe(
      "Couldn't save the weight unit. Check your connection, then choose it again.",
    );
    expect(accountUnitError('length')).toBe(
      "Couldn't save the measurement unit. Check your connection, then choose it again.",
    );
  });
});

describe('accountSave: the Units status word (Account 5.13)', () => {
  const idle: AccountSave = { inFlight: 0, word: '' };

  it('reads "Saving…" while a save runs, then "Saved"', () => {
    const saving = accountSave(idle, 'start');
    expect(saving.word).toBe('Saving…');
    expect(accountSave(saving, 'ok').word).toBe('Saved');
  });

  it('waits for the last of overlapping saves before "Saved"', () => {
    const two = accountSave(accountSave(idle, 'start'), 'start');
    const one = accountSave(two, 'ok');
    expect(one).toEqual({ inFlight: 1, word: 'Saving…' });
    expect(accountSave(one, 'ok')).toEqual({ inFlight: 0, word: 'Saved' });
  });

  it('clears the word when a save fails', () => {
    expect(accountSave(accountSave(idle, 'start'), 'fail')).toEqual({ inFlight: 0, word: '' });
  });

  it('rolls "Saved" away, but never while another save runs', () => {
    expect(accountSave({ inFlight: 0, word: 'Saved' }, 'clear').word).toBe('');
    expect(accountSave({ inFlight: 1, word: 'Saving…' }, 'clear').word).toBe('Saving…');
  });
});

describe('accountSignOutError: the failure line in the sign-out-everywhere sheet', () => {
  it('is empty until a sign-out fails, then says to check the connection and try again', () => {
    expect(accountSignOutError(null)).toBe('');
    expect(accountSignOutError(new Error('x'))).toBe(
      "Couldn't sign out. Check your connection, then try again.",
    );
  });
});
