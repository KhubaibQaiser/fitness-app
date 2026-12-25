import { describe, expect, it } from 'vitest';
import { authFieldSpec } from '../auth-copy';
import {
  authFirstEmpty,
  authReduce,
  initialAuthState,
  type AuthAction,
  type AuthState,
} from '../auth-state';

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
  const edit = (value: string) => ({ type: 'edit', field: 'email', value }) as const;
  const go = (view: 'signin' | 'forgot' | 'signup') => ({ type: 'go', view, fine: true }) as const;
  it('a different email unticks the box, and the same one typed back does not tick it (O644)', () => {
    const other = run(remembered, edit('b@example.com'));
    expect(other).toMatchObject({ remember: false, remembered: EMAIL });
    expect(run(other, edit(EMAIL)).remember).toBe(false);
    expect(run(remembered, edit(` ${EMAIL} `)).remember).toBe(true);
  });
  it('a tick given to the new email stays while that email is corrected (O644)', () => {
    const own = run(remembered, edit('b@exampl.com'), { type: 'remember', on: true });
    expect(run(own, edit('b@example.com')).remember).toBe(true);
  });
  it('never unticks a first-time box while the email is typed', () => {
    const first = run(initialAuthState('signin'), { type: 'remember', on: true }, edit('a'));
    expect(first.remember).toBe(true);
  });
  it('an email changed on another form comes to sign in unticked (O644)', () => {
    const forgot = initialAuthState('forgot', false, EMAIL);
    expect(run(forgot, edit('b@example.com'), go('signin'))).toMatchObject({
      remember: false,
      values: { email: 'b@example.com' },
    });
  });
  it('a tick given to the new email stays while that email is corrected on another form', () => {
    const own = run(remembered, edit('b@exampl.com'), { type: 'remember', on: true });
    const back = run(own, go('forgot'), edit('b@example.co'), edit('b@example.com'), go('signin'));
    expect(back).toMatchObject({ remember: true, values: { email: 'b@example.com' } });
  });
  it('an email emptied by hand stays empty on every form', () => {
    const emptied = run(remembered, go('forgot'), go('signin'), edit(''));
    const away = run(emptied, go('forgot'));
    expect(away.values.email).toBe('');
    expect(run(away, go('signin')).values.email).toBe('');
  });
  it.each([true, false])('a new email emptied on another form stays empty, ticked %s', (on) => {
    const other = run(remembered, edit('b@example.com'), { type: 'remember', on });
    const back = run(other, go('forgot'), edit(''), go('signin'));
    expect(back).toMatchObject({ remember: on, values: { email: '' } });
  });
  it('a ticked new email emptied on sign in brings no remembered email back', () => {
    const own = run(remembered, edit('b@example.com'), { type: 'remember', on: true });
    const away = run(own, edit(''), go('forgot'));
    expect(away.values.email).toBe('');
    expect(run(away, go('signin'))).toMatchObject({ remember: true, values: { email: '' } });
  });
  it('the first empty field is the password when the email is filled in', () => {
    expect(authFirstEmpty('signin', remembered.values)).toBe('password');
    expect(authFirstEmpty('signin', initialAuthState('signin').values)).toBe('email');
  });
  it('"Not you?" empties the password too, and withdraws its error (O645)', () => {
    const typed = run(remembered, { type: 'edit', field: 'password', value: 'correct-horse' });
    const wrong = { ...typed, errors: { password: 'x' } };
    expect(run(wrong, { type: 'forgetEmail' })).toMatchObject({
      values: { email: '', password: '' },
      errors: {},
    });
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
        { type: 'remember', on: s.remember },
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
