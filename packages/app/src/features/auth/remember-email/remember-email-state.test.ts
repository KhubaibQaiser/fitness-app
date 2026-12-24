import { describe, expect, it } from 'vitest';
import { authFieldSpec } from '../auth-copy';
import { authReduce, initialAuthState, type AuthAction, type AuthState } from '../auth-state';

const EMAIL = 'coach@example.com';
const run = (state: AuthState, ...actions: AuthAction[]) => actions.reduce(authReduce, state);
const remembered = initialAuthState('signin', false, EMAIL);

describe('"Remember my email" on the form (auth 5.10)', () => {
  it('is unticked with an empty field when nothing is remembered', () => {
    expect(initialAuthState('signin')).toMatchObject({
      remember: false,
      remembered: '',
      values: { email: '' },
    });
  });
  it('fills the email and ticks the box when one is remembered, and never the password', () => {
    expect(remembered).toMatchObject({
      remember: true,
      remembered: EMAIL,
      values: { email: EMAIL, password: '' },
    });
  });
  it('fills no other form', () => {
    expect(initialAuthState('forgot', false, EMAIL).values.email).toBe('');
    expect(initialAuthState('signup', false, EMAIL).values.email).toBe('');
  });
  it('fills sign in when the coach comes to it from another form, but never over a typed email', () => {
    const forgot = initialAuthState('forgot', false, EMAIL);
    const back = { type: 'go', view: 'signin', fine: true } as const;
    expect(run(forgot, back)).toMatchObject({
      values: { email: EMAIL },
      focus: { target: 'password' },
    });
    const typed = { type: 'edit', field: 'email', value: 'other@example.com' } as const;
    expect(run(forgot, typed, back).values.email).toBe('other@example.com');
  });
  it('the box follows a press, and keeps the choice across forms', () => {
    const off = run(remembered, { type: 'remember', on: false });
    expect(off.remember).toBe(false);
    expect(off.values.email).toBe(EMAIL);
    const away = run(
      off,
      { type: 'go', view: 'forgot', fine: true },
      { type: 'go', view: 'signin', fine: true },
    );
    expect(away.remember).toBe(false);
  });
  it('"Not you?" empties the field, unticks the box, focuses the field and says so', () => {
    const s = run(remembered, { type: 'forgetEmail' });
    expect(s).toMatchObject({
      remember: false,
      remembered: '',
      email: '',
      values: { email: '' },
      focus: { target: 'email' },
      live: { text: 'Email forgotten.' },
    });
    const away = run(
      s,
      { type: 'go', view: 'signup', fine: true },
      { type: 'go', view: 'signin', fine: true },
    );
    expect(away.values.email).toBe('');
  });
  it('neither does anything while a sign-in waits', () => {
    const waiting = run(
      remembered,
      { type: 'edit', field: 'password', value: 'correct-horse' },
      { type: 'submit' },
    );
    expect(waiting.phase).toBe('waiting');
    expect(run(waiting, { type: 'forgetEmail' }, { type: 'remember', on: false })).toBe(waiting);
  });
  it('a form that opens again after a good answer shows what was kept by it', () => {
    const signIn = (s: AuthState) =>
      run(
        s,
        { type: 'edit', field: 'email', value: ' new@example.com ' },
        { type: 'edit', field: 'password', value: 'correct-horse' },
        { type: 'submit' },
        { type: 'succeeded', from: 'signin' },
        { type: 'faulted', fine: true, from: 'signin' },
      );
    expect(signIn(remembered).remembered).toBe('new@example.com');
    expect(signIn(run(remembered, { type: 'remember', on: false })).remembered).toBe('');
  });
  it('leaves the autofill names as they were', () => {
    expect(authFieldSpec('signin', 'email').autoComplete).toBe('username');
    expect(authFieldSpec('signin', 'password').autoComplete).toBe('current-password');
  });
});
