import { describe, expect, it } from 'vitest';
import { AUTH_SIGNED_OUT_UNCONFIRMED, type AuthView } from './auth-copy';
import {
  AUTH_RESET_SIGN_IN,
  authReduce,
  createAuthStore,
  initialAuthState,
  type AuthAction,
  type AuthState,
} from './auth-state';

/** An answer in these tests comes from the content showing, unless the test says otherwise. */
type Loose = AuthAction extends infer A
  ? A extends { from: unknown }
    ? Omit<A, 'from'> & { from?: AuthView }
    : A
  : never;
const answeredFrom = (action: Loose, view: AuthView): AuthAction => {
  switch (action.type) {
    case 'failed':
    case 'next':
    case 'succeeded':
    case 'resent':
    case 'passwordSaved':
    case 'resetSignedOut':
    case 'faulted':
      return { ...action, from: action.from ?? view };
    default:
      return action;
  }
};
const run = (state: AuthState, ...actions: Loose[]) =>
  actions.reduce((s, action) => authReduce(s, answeredFrom(action, s.view)), state);
const typed = (
  field: 'email' | 'password' | 'name' | 'phone' | 'code' | 'joinCode',
  value: string,
): Loose => ({
  type: 'edit',
  field,
  value,
});
const start = initialAuthState('signin');
/** The call succeeded: what was sent goes with the action. */
const next = (email = 'coach@example.com', fine = true): Loose => ({
  type: 'next',
  email,
  fine,
});

describe('submit (doc 7.4, 10.4)', () => {
  it('with problems shows each sentence, focuses the first failing field and announces them; no call is made', () => {
    const s = run(start, { type: 'submit' });
    expect(s.errors).toEqual({
      email: 'Enter your email address.',
      password: 'Enter your password.',
    });
    expect(s.phase).toBe('idle');
    expect(s.focus).toMatchObject({ target: 'email' });
    expect(s.alert.text).toBe('2 problems. Enter your email address. Enter your password.');
  });
  it('without problems waits, says the waiting words and clears the old notice first', () => {
    const noticed = run(
      start,
      typed('email', 'coach@example.com'),
      typed('password', 'correct-horse'),
      { type: 'submit' },
      {
        type: 'failed',
        outcome: { kind: 'notice', notice: { icon: 'off', text: 'x' }, retry: true },
      },
    );
    expect(noticed.notice?.text).toBe('x');
    const s = run(noticed, { type: 'submit' });
    expect(s).toMatchObject({ phase: 'waiting', notice: null, retry: false });
    expect(s.live.text).toBe('Signing in…');
  });
  it('is ignored while waiting, and so are the links and the resend', () => {
    const waiting = run(start, typed('email', 'abc'), typed('password', '12345678'), {
      type: 'submit',
    });
    expect(run(waiting, { type: 'submit' })).toBe(waiting);
    expect(run(waiting, { type: 'go', view: 'signup', fine: true })).toBe(waiting);
    expect(run(waiting, { type: 'resend' })).toBe(waiting);
  });
});

describe('an answer (doc 7.5)', () => {
  const waiting = run(start, typed('email', 'abc'), typed('password', '12345678'), {
    type: 'submit',
  });
  it('a field answer shows under the field, focuses it and shakes once when it should', () => {
    const s = run(waiting, {
      type: 'failed',
      outcome: {
        kind: 'field',
        field: 'password',
        message: 'Email or password is incorrect.',
        shake: true,
      },
    });
    expect(s).toMatchObject({
      phase: 'idle',
      errors: { password: 'Email or password is incorrect.' },
    });
    expect(s.shake).toEqual({ field: 'password', n: 1 });
    expect(s.focus.target).toBe('password');
    expect(s.alert.text).toBe('Email or password is incorrect.');
  });
  it('"Try again" only after no answer, and an edit turns it back (5.7, 7.7)', () => {
    const s = run(waiting, {
      type: 'failed',
      outcome: { kind: 'notice', notice: { icon: 'off', text: 'n' }, retry: true },
    });
    expect(s.retry).toBe(true);
    expect(run(s, typed('email', 'abcd')).retry).toBe(false);
  });
  it('success keeps the panel shut to input and says the success words; a reset changes the sentence', () => {
    const ok = run(waiting, { type: 'succeeded' });
    expect(ok).toMatchObject({ phase: 'success', done: false });
    expect(ok.live.text).toBe('Signed in.');
    expect(run(ok, typed('email', 'zzz')).values.email).toBe('abc');
    const reset = run(
      initialAuthState('forgot'),
      typed('email', 'coach@example.com'),
      { type: 'submit' },
      next(),
      typed('code', '481516'),
      typed('password', 'correct-horse'),
      { type: 'submit' },
      { type: 'succeeded' },
    );
    expect(reset).toMatchObject({ view: 'reset', done: true });
    expect(reset.live.text).toBe('Password updated. Signing you in.');
  });
});

describe('edit after an error (doc 7.7, 14.2)', () => {
  it('withdraws that field’s own error only, moves no focus and repeats no alert', () => {
    const bad = run(initialAuthState('signup'), { type: 'submit' });
    expect(Object.keys(bad.errors)).toEqual(['name', 'email', 'phone', 'password']);
    const s = run(bad, typed('name', 'S'));
    expect(Object.keys(s.errors)).toEqual(['email', 'phone', 'password']);
    expect(s.focus).toBe(bad.focus);
    expect(s.alert).toBe(bad.alert);
  });
});

describe('between the contents (doc 7.6)', () => {
  it('carries the email from sign in to forgot to reset and back, but not into sign-up', () => {
    const forgot = run(
      start,
      typed('email', ' coach@example.com '),
      typed('password', 'secret-pass'),
      { type: 'go', view: 'forgot', fine: true },
    );
    expect(forgot).toMatchObject({
      view: 'forgot',
      direction: 1,
      values: { email: 'coach@example.com', password: '' },
    });
    expect(forgot.focus.target).toBe('email');
    const reset = run(forgot, { type: 'submit' }, next());
    expect(reset).toMatchObject({
      view: 'reset',
      direction: 1,
      email: 'coach@example.com',
      phase: 'idle',
    });
    expect(reset.focus.target).toBe('code');
    const back = run(reset, { type: 'go', view: 'signin', fine: false });
    expect(back).toMatchObject({
      view: 'signin',
      direction: -1,
      values: { email: 'coach@example.com' },
    });
    expect(back.focus.target).toBe('panel');
    expect(run(back, { type: 'go', view: 'signup', fine: true }).values.email).toBe('');
  });
  it('arrives fresh: no values, errors, notice or retry words, and says the new sentence', () => {
    const s = run(start, { type: 'submit' }, { type: 'go', view: 'signup', fine: true });
    expect(s).toMatchObject({ errors: {}, notice: null, retry: false, phase: 'idle' });
    expect(s.live.text).toBe('Create your coaching workspace.');
    expect(s.focus.target).toBe('name');
  });
  const details = run(
    initialAuthState('signup'),
    typed('name', 'Sample Coach'),
    typed('email', 'coach@example.com'),
    typed('phone', '+923000000000'),
    typed('password', 'correct-horse'),
    { type: 'submit' },
    {
      type: 'next',
      email: 'coach@example.com',
      fine: true,
      details: {
        name: 'Sample Coach',
        email: 'coach@example.com',
        phone: '+923000000000',
        password: 'correct-horse',
        joinCode: '',
        code: '',
      },
    },
  );
  it('"Edit details" returns to the details with every value still filled in (5.6, O200)', () => {
    expect(details).toMatchObject({ view: 'code', email: 'coach@example.com' });
    const s = run(details, typed('code', '12'), {
      type: 'go',
      view: 'signup',
      fine: true,
      keep: true,
    });
    expect(s).toMatchObject({ view: 'signup', direction: -1 });
    expect(s.values).toMatchObject({
      name: 'Sample Coach',
      phone: '+923000000000',
      password: 'correct-horse',
      code: '',
    });
  });
  it('a duplicate found at confirm goes back to the details and shows it there (10.3)', () => {
    const s = run(
      details,
      typed('code', '123456'),
      { type: 'submit' },
      {
        type: 'failed',
        outcome: {
          kind: 'details',
          field: 'phone',
          message: 'An account with this phone already exists.',
        },
      },
    );
    expect(s).toMatchObject({
      view: 'signup',
      errors: { phone: 'An account with this phone already exists.' },
    });
    expect(s.values.name).toBe('Sample Coach');
    expect(s.focus.target).toBe('phone');
  });
});

describe('the next step uses what was sent, not what is in the field now (fix round 1, B1 and U2)', () => {
  const sent = {
    name: 'Sample Coach',
    email: 'coach@example.com',
    phone: '+923000000000',
    password: 'correct-horse',
    joinCode: '',
    code: '',
  };
  const waiting = run(
    initialAuthState('signup'),
    typed('name', sent.name),
    typed('email', sent.email),
    typed('phone', sent.phone),
    typed('password', sent.password),
    { type: 'submit' },
  );
  it('an email edited while the request waits does not become the address the code went to', () => {
    const s = run(waiting, typed('email', 'other@example.com'), {
      type: 'next',
      email: sent.email,
      fine: true,
      details: sent,
    });
    expect(s).toMatchObject({ view: 'code', email: 'coach@example.com' });
    expect(s.details).toEqual(sent);
    const forgot = run(
      initialAuthState('forgot'),
      typed('email', sent.email),
      { type: 'submit' },
      typed('email', 'x@example.com'),
      next(sent.email),
    );
    expect(forgot).toMatchObject({ view: 'reset', email: 'coach@example.com' });
  });
  it('on touch the code step focuses the panel, so the keyboard waits for a tap (7.6)', () => {
    expect(run(waiting, next(sent.email, false)).focus.target).toBe('panel');
    expect(run(waiting, next(sent.email, true)).focus.target).toBe('code');
  });
});

describe('resend (doc 5.7)', () => {
  const code = run(
    initialAuthState('forgot'),
    typed('email', 'coach@example.com'),
    { type: 'submit' },
    next(),
  );
  const expired = run(
    code,
    typed('code', '481516'),
    typed('password', 'correct-horse'),
    { type: 'submit' },
    {
      type: 'failed',
      outcome: {
        kind: 'field',
        field: 'code',
        message: 'That code has expired. Send a new one.',
        shake: false,
      },
    },
  );
  it('a second press does nothing while it waits; the panel’s other buttons stay live', () => {
    const s = run(expired, { type: 'resend' });
    expect(s.resending).toBe(true);
    expect(run(s, { type: 'resend' })).toBe(s);
    expect(s.phase).toBe('idle');
  });
  it('then withdraws every error, empties the cells, says a new code is on its way and focuses the code', () => {
    const s = run(expired, { type: 'resend' }, { type: 'resent' });
    expect(s).toMatchObject({
      resending: false,
      errors: {},
      codeHelper: 'A new code is on its way.',
    });
    expect(s.values).toMatchObject({ code: '', password: 'correct-horse' });
    expect(s.live.text).toBe('A new code is on its way.');
    expect(s.focus.target).toBe('code');
    expect(run(s, typed('code', '1')).codeHelper).toBe('A new code is on its way.');
  });
  it('a failed resend is a notice', () => {
    const s = run(
      expired,
      { type: 'resend' },
      {
        type: 'failed',
        outcome: {
          kind: 'notice',
          notice: { icon: 'warn', text: "We couldn't send a new code. Try again." },
          retry: false,
        },
      },
    );
    expect(s).toMatchObject({
      resending: false,
      notice: { text: "We couldn't send a new code. Try again." },
    });
  });
});

describe('late answers, leftovers and the reset that cannot sign in (fix round 1)', () => {
  const code = run(
    initialAuthState('forgot'),
    typed('email', 'coach@example.com'),
    { type: 'submit' },
    next(),
  );
  it('an answer for a content the coach has left is dropped: a resend that returns after "Back to sign in"', () => {
    const left = run(code, { type: 'resend' }, { type: 'go', view: 'signin', fine: true });
    expect(left).toMatchObject({ view: 'signin', resending: false });
    expect(run(left, { type: 'resent', from: 'reset' })).toBe(left);
    const failed: Loose = {
      type: 'failed',
      from: 'reset',
      outcome: { kind: 'notice', notice: { icon: 'warn', text: 'late' }, retry: false },
    };
    expect(run(left, failed)).toBe(left);
  });
  it('a successful resend withdraws a notice too (5.7)', () => {
    const noticed = run(
      code,
      { type: 'resend' },
      {
        type: 'failed',
        outcome: { kind: 'notice', notice: { icon: 'warn', text: 'n' }, retry: false },
      },
    );
    expect(run(noticed, { type: 'resend' }, { type: 'resent' }).notice).toBeNull();
  });
  it('a reset that went through but could not sign in goes on to sign in, email carried, and says so', () => {
    const s = run(
      code,
      typed('code', '481516'),
      typed('password', 'correct-horse'),
      { type: 'submit' },
      {
        type: 'resetSignedOut',
        fine: true,
      },
    );
    expect(s).toMatchObject({ view: 'signin', phase: 'idle', direction: -1 });
    expect(s.values).toMatchObject({ email: 'coach@example.com', password: '', code: '' });
    expect(s.notice).toEqual({ icon: 'warn', text: AUTH_RESET_SIGN_IN });
    expect(s.alert.text).toBe('Your password is updated. Sign in with your new password.');
    expect(s.focus.target).toBe('password');
  });
  const sent = {
    name: 'Sample Coach',
    email: 'coach@example.com',
    phone: '+923000000000',
    password: 'correct-horse',
    joinCode: '',
    code: '',
  };
  const onCode = run(initialAuthState('signup'), {
    type: 'next',
    email: sent.email,
    fine: true,
    details: sent,
  });
  it('the kept details (they hold a password) go when the coach leaves sign-up, and on success', () => {
    expect(onCode.details).toEqual(sent);
    expect(run(onCode, { type: 'go', view: 'signup', fine: true, keep: true }).details).toEqual(
      sent,
    );
    expect(run(onCode, { type: 'go', view: 'signin', fine: true }).details).toBeNull();
    expect(
      run(onCode, typed('code', '123456'), { type: 'submit' }, { type: 'succeeded' }).details,
    ).toBeNull();
  });
  it('a route change while a request waits is not followed until it settles (item 10)', () => {
    const waiting = run(start, typed('email', 'abc'), typed('password', '12345678'), {
      type: 'submit',
    });
    const held = run(waiting, { type: 'go', view: 'signup', fine: true });
    expect(held).toBe(waiting);
    const settled = run(held, {
      type: 'failed',
      outcome: { kind: 'notice', notice: { icon: 'off', text: 'n' }, retry: true },
    });
    expect(run(settled, { type: 'go', view: 'signup', fine: true }).view).toBe('signup');
  });
});

describe('a fault of the app after a good answer (fix round 3, R3 and R4)', () => {
  const reset = run(
    initialAuthState('forgot'),
    typed('email', 'coach@example.com'),
    { type: 'submit' },
    next(),
    typed('code', '481516'),
    typed('password', 'correct-horse'),
    { type: 'submit' },
    { type: 'succeeded' },
  );
  it('on the reset step: the code is spent, so on to sign in, email carried, the sentence no longer says done', () => {
    expect(reset).toMatchObject({ view: 'reset', phase: 'success', done: true });
    const s = run(reset, { type: 'faulted', fine: true });
    expect(s).toMatchObject({ view: 'signin', phase: 'idle', done: false, direction: -1 });
    expect(s.values).toMatchObject({ email: 'coach@example.com', password: '', code: '' });
    expect(s.notice).toEqual({
      icon: 'warn',
      text: 'GymOS is having trouble. Try again in a minute.',
    });
    expect(s.alert.text).toBe('GymOS is having trouble. Try again in a minute.');
  });
  it('on sign in: the form opens again where it is, values kept', () => {
    const ok = run(
      start,
      typed('email', 'coach@example.com'),
      typed('password', 'correct-horse'),
      { type: 'submit' },
      { type: 'succeeded' },
    );
    const s = run(ok, { type: 'faulted', fine: true });
    expect(s).toMatchObject({ view: 'signin', phase: 'idle', notice: { icon: 'warn' } });
    expect(s.values.password).toBe('correct-horse');
  });
  it('a late fault for a content the coach has left changes nothing', () => {
    expect(run(start, { type: 'faulted', fine: true, from: 'reset' })).toBe(start);
  });
});

describe('what was typed in secret is dropped at the hand-off (PR A4 fix round 1, item 2)', () => {
  it('clears the password, the code and the kept details, and nothing else', () => {
    const start: AuthState = initialAuthState('signin');
    const typed = (['email', 'password', 'code'] as const).reduce(
      (s, field) => authReduce(s, { type: 'edit', field, value: `${field}-typed` }),
      start,
    );
    const after = authReduce(
      { ...typed, phase: 'success', details: { ...typed.values, name: 'S' } },
      { type: 'forget' },
    );
    expect(after.values).toMatchObject({ email: 'email-typed', password: '', code: '' });
    expect(after.details).toBeNull();
    expect(after.phase).toBe('success');
  });
  it('says a line that is not the form’s own in the polite region, once per call (fix round 2, H7)', () => {
    const start = initialAuthState('signin');
    const said = authReduce(start, { type: 'say', text: 'Today. 8 clients need you.' });
    expect(said.live).toEqual({ text: 'Today. 8 clients need you.', n: start.live.n + 1 });
    expect(said.alert).toBe(start.alert);
  });
});

describe('the notice for an unconfirmed sign-out', () => {
  it('opens sign in with the notice and speaks it', () => {
    const s = initialAuthState('signin', true);
    expect(s.notice).toEqual({ icon: 'warn', text: AUTH_SIGNED_OUT_UNCONFIRMED });
    expect(s.alert.text).toBe(AUTH_SIGNED_OUT_UNCONFIRMED);
  });
  it('opens no other content with it, and not without the flag', () => {
    expect(initialAuthState('signup', true).notice).toBeNull();
    expect(initialAuthState('signin').notice).toBeNull();
  });
  it('is gone after the first submit, as any notice is', () => {
    const s = authReduce(initialAuthState('signin', true), { type: 'submit' });
    expect(s.notice).toBeNull();
  });
});

describe('the store (#562)', () => {
  it('holds every dispatch at once, and tells its listeners only of a change', () => {
    const store = createAuthStore(initialAuthState('signin'));
    let heard = 0;
    const stop = store.subscribe(() => (heard += 1));
    store.dispatch({ type: 'edit', field: 'email', value: 'c' });
    expect(store.get().values.email).toBe('c');
    // A link while the same content shows changes nothing.
    store.dispatch({ type: 'go', view: 'signin', fine: true });
    expect(heard).toBe(1);
    stop();
    store.dispatch({ type: 'edit', field: 'email', value: 'co' });
    expect(heard).toBe(1);
    expect(store.get().values.email).toBe('co');
  });
});

describe('the box that asks for a person', () => {
  const waiting = run(
    start,
    typed('email', 'coach@example.com'),
    typed('password', 'correct-horse'),
    { type: 'submit' },
  );
  const shown = run(waiting, { type: 'check', shown: true, heldFocus: false });

  it('is said when it shows, and the way to another form opens with it', () => {
    expect(shown.live.text).toBe("Confirm you're a person to go on.");
    const forgot: Loose = { type: 'go', view: 'forgot', fine: false };
    expect(run(waiting, forgot)).toBe(waiting);
    const left = run(shown, forgot);
    expect(left).toMatchObject({ view: 'forgot', phase: 'idle', checking: false });
    expect(left.values.email).toBe('coach@example.com');
  });

  it('closes that way again once answered', () => {
    const answered = run(shown, { type: 'check', shown: false, heldFocus: false });
    expect(run(answered, { type: 'go', view: 'forgot', fine: false })).toBe(answered);
    expect(answered.focus).toEqual(shown.focus);
  });

  it('gives focus to the panel when it went away with it', () => {
    const answered = run(shown, { type: 'check', shown: false, heldFocus: true });
    expect(answered.focus).toEqual({ target: 'panel', n: shown.focus.n + 1 });
  });

  it('keeps the way closed once the sign-in went through', () => {
    const done = run(shown, { type: 'succeeded' });
    expect(done.checking).toBe(true);
    expect(run(done, { type: 'go', view: 'forgot', fine: false })).toBe(done);
  });

  it('left after the new password was saved, says that it was', () => {
    const reset = run(
      initialAuthState('forgot'),
      typed('email', 'coach@example.com'),
      { type: 'submit' },
      { type: 'next', email: 'coach@example.com', fine: true },
      typed('code', '481516'),
      typed('password', 'correct-horse'),
      { type: 'submit' },
      { type: 'check', shown: true, heldFocus: false },
    );
    const back: Loose = { type: 'go', view: 'signin', fine: true };
    expect(run(reset, back).notice).toBeNull();
    const left = run(reset, { type: 'passwordSaved' }, back);
    expect(left).toMatchObject({ view: 'signin', phase: 'idle', checking: false });
    expect(left.values.email).toBe('coach@example.com');
    expect(left.notice).toEqual({ icon: 'warn', text: AUTH_RESET_SIGN_IN });
    const again = run(left, { type: 'go', view: 'forgot', fine: true }, back);
    expect(again.notice).toBeNull();
  });

  it('of a resend keeps the way closed while a submitted reset waits', () => {
    const resending = run(
      initialAuthState('forgot'),
      typed('email', 'coach@example.com'),
      { type: 'submit' },
      { type: 'next', email: 'coach@example.com', fine: true },
      typed('code', '481516'),
      typed('password', 'correct-horse'),
      { type: 'resend' },
      { type: 'check', shown: true, heldFocus: false },
    );
    const back: Loose = { type: 'go', view: 'signin', fine: true };
    expect(run(resending, back).view).toBe('signin');
    const submitted = run(resending, { type: 'submit' });
    expect(submitted.phase).toBe('waiting');
    expect(run(submitted, back)).toBe(submitted);
  });

  it('changes nothing when it never showed', () => {
    expect(run(waiting, { type: 'check', shown: false, heldFocus: false })).toBe(waiting);
  });
});
