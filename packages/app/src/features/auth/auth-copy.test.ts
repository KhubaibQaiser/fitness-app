import { describe, expect, it } from 'vitest';
import {
  AUTH_BUTTON,
  AUTH_FIELDS,
  AUTH_FOOTER,
  AUTH_ORDER,
  AUTH_SENTENCE,
  AUTH_SIGNED_OUT_UNCONFIRMED,
  authDirection,
  authFieldSpec,
  authProblems,
  authValidate,
  type AuthView,
} from './auth-copy';
import { authDocRow, authDocRows } from './auth-doc.test-util';

const EMPTY = { name: '', email: '', phone: '', password: '', joinCode: '', code: '' };
const FORM: Record<AuthView, string> = {
  signin: 'Sign in',
  signup: 'Create account',
  code: 'Code step',
  forgot: 'Forgot',
  reset: 'Reset',
};

describe('the words on the sky and the buttons (doc 5.1, 5.7)', () => {
  const sentences = authDocRows('### 5.1 Brand', '### 5.2 Panel');
  const buttons = authDocRows('### 5.7 Buttons', '### 5.8');
  it.each(AUTH_ORDER)('%s', (view) => {
    expect(sentences.some((row) => row[1] === `"${AUTH_SENTENCE[view]}"`)).toBe(true);
    const row = authDocRow(buttons, `"${AUTH_BUTTON[view].idle}"`);
    expect(row[0]).toBe(FORM[view]);
    expect(row[2]).toBe(`"${AUTH_BUTTON[view].waiting}"`);
  });
  it('orders the contents as the file does, so a later one arrives from the right (7.6)', () => {
    expect(AUTH_ORDER).toEqual(['signin', 'forgot', 'reset', 'signup', 'code']);
    expect(authDirection('signin', 'signup')).toBe(1);
    expect(authDirection('code', 'signin')).toBe(-1);
  });
});

describe('fields (doc 5.3)', () => {
  const rows = authDocRows('### 5.3 Fields', '**Field rules and sentences**');
  const docForm: Record<AuthView, string> = { ...FORM, forgot: 'Forgot password' };
  it.each(AUTH_ORDER.flatMap((view) => AUTH_FIELDS[view].map((field) => [view, field] as const)))(
    '%s %s has the doc label, required mark, placeholder and helper',
    (view, field) => {
      const spec = authFieldSpec(view, field);
      const row = rows.find((r) => r[0] === docForm[view] && r[1] === spec.label);
      if (row === undefined) throw new Error(`no doc row for ${view} ${spec.label}`);
      expect(row[2]).toBe(spec.required ? 'Yes' : 'No');
      expect(row[4]).toBe(`\`${spec.autoComplete}\``);
      expect(row[5]).toBe(spec.placeholder === undefined ? 'none' : `"${spec.placeholder}"`);
      expect(row[6]).toBe(spec.helper === undefined ? '' : `"${spec.helper}"`);
    },
  );
});

describe('field rules (doc 5.3): submit is never blocked, each missing field gets its sentence', () => {
  const rows = authDocRows('**Field rules and sentences**', '### 5.4');
  it.each(AUTH_ORDER)('%s: every sentence for an empty form is the doc row', (view) => {
    const errors = authValidate(view, EMPTY);
    for (const field of AUTH_FIELDS[view]) {
      const spec = authFieldSpec(view, field);
      const row = rows.find((r) => r[0] === FORM[view] && r[1] === spec.label);
      if (field === 'joinCode') expect(errors[field]).toBeUndefined();
      else expect(row?.[3]).toContain(`"${errors[field]}"`);
    }
  });
  it('keeps the thresholds: 3 and 8 at sign in, 4, 7 and 8 at sign-up, six digits', () => {
    expect(authValidate('signin', { ...EMPTY, email: ' ab ', password: '1234567' })).toEqual({
      email: 'Enter your email address.',
      password: 'Passwords have at least 8 characters.',
    });
    expect(authValidate('signin', { ...EMPTY, email: 'abc', password: '12345678' })).toEqual({});
    expect(
      authValidate('signup', {
        ...EMPTY,
        name: 'A',
        email: 'a@b.',
        phone: '1234567',
        password: '12345678',
      }),
    ).toEqual({});
    expect(
      authValidate('signup', {
        ...EMPTY,
        name: ' ',
        email: 'a@b',
        phone: '123456',
        password: '1234567',
      }),
    ).toEqual({
      name: 'Enter your full name.',
      email: 'Enter your email address.',
      phone: 'Enter your phone number, with its country or area code.',
      password: 'Use at least 8 characters.',
    });
    expect(authValidate('code', { ...EMPTY, code: '12345' })).toEqual({
      code: 'Enter all 6 digits of the code.',
    });
    expect(authValidate('reset', { ...EMPTY, code: '123456', password: '12345678' })).toEqual({});
  });
  it('announces "N problems." first when more than one (section 9)', () => {
    expect(authProblems('signin', authValidate('signin', EMPTY))).toBe(
      '2 problems. Enter your email address. Enter your password.',
    );
    expect(authProblems('code', authValidate('code', EMPTY))).toBe(
      'Enter all 6 digits of the code.',
    );
  });
});

describe('the footer row (doc 5.6)', () => {
  const rows = authDocRows('| Content                 | Footer left', '**"Edit details"');
  const name: Record<AuthView, string> = {
    signin: 'Sign in',
    signup: 'Create account, details',
    code: 'Create account, code',
    forgot: 'Forgot password',
    reset: 'Reset',
  };
  it.each(AUTH_ORDER)('%s', (view) => {
    const row = rows.find((r) => r[0] === name[view]);
    const words = [AUTH_FOOTER[view].text, ...AUTH_FOOTER[view].links.map((l) => l.label)].filter(
      (w) => w !== undefined,
    );
    for (const word of words) expect(`${row?.[1]} ${row?.[2]}`).toContain(`"${word}"`);
  });
});

describe('the notice after a sign-out the server did not confirm', () => {
  it('says this device is out and the server session may stay active', () => {
    expect(AUTH_SIGNED_OUT_UNCONFIRMED).toBe(
      "You're signed out on this device. We couldn't confirm it with the server, so the session may stay active until it expires.",
    );
  });
});
