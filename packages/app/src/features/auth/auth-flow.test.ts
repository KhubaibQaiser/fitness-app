import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@gymos/contracts';
import { AUTH_FIELDS, type AuthValues } from './auth-copy';
import { authResend, authSubmit, type AuthApi, type AuthFlowDeps } from './auth-flow';
import { authReduce, initialAuthState, type AuthAction, type AuthState } from './auth-state';
import { AUTH_TEST_TOKENS } from './auth-token.test-util';
import { HumanCheckError } from './human-check/human-check-error';

vi.mock('@gymos/ui', () => ({}));
vi.spyOn(console, 'warn').mockImplementation(() => undefined);

const later = <T>() => {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((ok, no) => {
    resolve = ok;
    reject = no;
  });
  return { promise, resolve, reject };
};

/** The screen as the flow sees it: a state the dispatches reduce, and what happened, in order. */
const screen = (start: AuthState) => {
  const log: string[] = [];
  const world = { state: start, on: true };
  const api = {
    login: vi.fn(() => Promise.resolve(AUTH_TEST_TOKENS)),
    signupCoachStart: vi.fn<AuthApi['signupCoachStart']>(() => Promise.resolve({ ok: true })),
    signupCoachConfirm: vi.fn(() => Promise.resolve(AUTH_TEST_TOKENS)),
    signupCoachResend: vi.fn(() => Promise.resolve({ ok: true })),
    forgotPassword: vi.fn<AuthApi['forgotPassword']>(() => Promise.resolve({ ok: true })),
    resetPassword: vi.fn(() => Promise.resolve({ ok: true })),
  };
  const rememberEmail = vi.fn();
  const human = vi.fn((_action: string, _wanted?: boolean): Promise<string | undefined> =>
    Promise.resolve('person'),
  );
  const deps: AuthFlowDeps = {
    api,
    human,
    state: () => world.state,
    dispatch: (action: AuthAction) => {
      log.push(action.type);
      world.state = authReduce(world.state, action);
    },
    busy: { current: false },
    resendBusy: { current: false },
    guard: () => {
      const view = world.state.view;
      return () => world.on && world.state.view === view;
    },
    pointerFine: () => true,
    wait: (ms) => {
      log.push(`wait ${ms}`);
      return Promise.resolve();
    },
    rememberEmail,
    clearSession: () => log.push('clearSession'),
    begin: () => log.push('begin'),
    // The session replaces the auth screen: the route changes on the web, the root guard acts on native.
    signedIn: () => {
      log.push('signedIn');
      world.on = false;
    },
    leaving: () => false,
    callOff: () => log.push('calledOff'),
  };
  return { world, log, api, deps, human, rememberEmail };
};
const typed = (state: AuthState, values: Partial<AuthValues>) =>
  AUTH_FIELDS[state.view].reduce((s, field) => {
    const value = values[field];
    return value === undefined ? s : authReduce(s, { type: 'edit', field, value });
  }, state);
const signin = typed(initialAuthState('signin'), {
  email: ' coach@example.com ',
  password: 'correct-horse',
});

beforeEach(() => vi.mocked(console.warn).mockClear());

describe('submit (auth 7.4, 7.5, 7.8)', () => {
  it('with problems makes no call', async () => {
    const s = screen(initialAuthState('signin'));
    await authSubmit(s.deps);
    expect(s.api.login).not.toHaveBeenCalled();
    expect(s.world.state.errors.email).toBe('Enter your email address.');
  });
  it('success: the call answers, the check draws, the hold passes, then the session begins', async () => {
    const s = screen(signin);
    s.api.login.mockImplementation(() => {
      s.log.push('tokens');
      return Promise.resolve(AUTH_TEST_TOKENS);
    });
    await authSubmit(s.deps);
    expect(s.api.login).toHaveBeenCalledWith('coach@example.com', 'correct-horse');
    expect(s.log).toEqual([
      'submit',
      'tokens',
      'succeeded',
      'begin',
      'wait 400',
      'signedIn',
      'wait 8000',
    ]);
  });
  it('a sign-in with "Remember my email" ticked keeps the email that was sent, and nothing else', async () => {
    const s = screen(authReduce(signin, { type: 'remember', on: true }));
    await authSubmit(s.deps);
    expect(s.rememberEmail.mock.calls).toEqual([['coach@example.com']]);
  });
  it('a sign-in with it unticked removes an older one', async () => {
    const s = screen(signin);
    await authSubmit(s.deps);
    expect(s.rememberEmail.mock.calls).toEqual([['']]);
  });
  it('a failed sign-in keeps and removes nothing', async () => {
    const s = screen(authReduce(signin, { type: 'remember', on: true }));
    s.api.login.mockRejectedValue(new ApiError(401, 'INVALID_CREDENTIALS', 't'));
    await authSubmit(s.deps);
    expect(s.rememberEmail).not.toHaveBeenCalled();
  });
  it('a reset holds 700 ms so the sentence can be read', async () => {
    const reset = typed(
      authReduce(
        authReduce(typed(initialAuthState('forgot'), { email: 'coach@example.com' }), {
          type: 'submit',
        }),
        {
          type: 'next',
          email: 'coach@example.com',
          fine: true,
          from: 'forgot',
        },
      ),
      { code: '481516', password: 'correct-horse' },
    );
    const s = screen(reset);
    await authSubmit(s.deps);
    expect(s.api.resetPassword).toHaveBeenCalledWith(
      'coach@example.com',
      '481516',
      'correct-horse',
    );
    expect(s.log).toEqual([
      'submit',
      'passwordSaved',
      'succeeded',
      'begin',
      'wait 700',
      'signedIn',
      'wait 8000',
    ]);
    expect(s.rememberEmail).not.toHaveBeenCalled();
    // The reset goes through, the sign-in after it does not: on to sign in, and the reset form shows no failure.
    const t = screen(reset);
    t.api.login.mockRejectedValue(new ApiError(500, 'X', 't'));
    await authSubmit(t.deps);
    expect(t.log).toEqual(['submit', 'passwordSaved', 'clearSession', 'resetSignedOut']);
    expect(t.world.state).toMatchObject({ view: 'signin', values: { email: 'coach@example.com' } });
    expect(t.world.state.notice?.text).toBe(
      'Your password is updated. Sign in with your new password.',
    );
  });
  it('sends what was typed before the press, though no render ran in between (#562)', async () => {
    // Native batches keystrokes: a press can come before the render that shows them. The flow reads the
    // state when pressed, the state the reducer moves to waiting, not the last render's copy.
    const s = screen(initialAuthState('signin'));
    s.deps.dispatch({ type: 'edit', field: 'email', value: 'coach@example.com' });
    s.deps.dispatch({ type: 'edit', field: 'password', value: 'correct-horse' });
    await authSubmit(s.deps);
    expect(s.api.login).toHaveBeenCalledWith('coach@example.com', 'correct-horse');
    expect(s.world.state.phase).not.toBe('waiting');
  });
  it('a fault of the app after a good answer is not taken for an API failure (#562 review N1)', async () => {
    const s = screen(typed(initialAuthState('forgot'), { email: 'coach@example.com' }));
    const fault = new Error('auth: forgot has no next step');
    const dispatch = s.deps.dispatch;
    s.deps.dispatch = (action) => {
      if (action.type === 'next') throw fault;
      dispatch(action);
    };
    await expect(authSubmit(s.deps)).rejects.toBe(fault);
    expect(s.log).toEqual(['submit']);
    expect(console.warn).not.toHaveBeenCalled();
  });
  it('a second submit while the first waits does nothing (two Enters in one frame)', async () => {
    const s = screen(signin);
    const pending = later<typeof AUTH_TEST_TOKENS>();
    s.api.login.mockReturnValue(pending.promise);
    const first = authSubmit(s.deps);
    await authSubmit(s.deps);
    expect(s.api.login).toHaveBeenCalledTimes(1);
    pending.resolve(AUTH_TEST_TOKENS);
    await first;
  });
  it('B1: an email edited while sign-up start waits is not the address the code step uses', async () => {
    const details = typed(initialAuthState('signup'), {
      name: 'Sample Coach',
      email: 'coach@example.com',
      phone: '+923000000000',
      password: 'correct-horse',
    });
    const s = screen(details);
    const pending = later<unknown>();
    s.api.signupCoachStart.mockReturnValue(pending.promise);
    const run = authSubmit(s.deps);
    s.deps.dispatch({ type: 'edit', field: 'email', value: 'other@example.com' });
    pending.resolve({ ok: true });
    await run;
    expect(s.world.state).toMatchObject({ view: 'code', email: 'coach@example.com' });
    expect(s.world.state.details?.email).toBe('coach@example.com');
  });
  it('the session hint is cleared only where a session could have been set', async () => {
    const s = screen(signin);
    s.api.login.mockRejectedValue(new ApiError(401, 'INVALID_CREDENTIALS', 't'));
    await authSubmit(s.deps);
    expect(s.log).toEqual(['submit', 'clearSession', 'failed']);
    const f = screen(typed(initialAuthState('forgot'), { email: 'coach@example.com' }));
    f.api.forgotPassword.mockRejectedValue(new ApiError(429, 'RATE_LIMITED', 't'));
    await authSubmit(f.deps);
    expect(f.log).toEqual(['submit', 'failed']);
  });
  it('an unmount while the request waits: nothing is set afterwards', async () => {
    const s = screen(signin);
    const pending = later<typeof AUTH_TEST_TOKENS>();
    s.api.login.mockReturnValue(pending.promise);
    const run = authSubmit(s.deps);
    s.world.on = false;
    pending.resolve(AUTH_TEST_TOKENS);
    await run;
    expect(s.log).toEqual(['submit']);
    const during = screen(signin);
    during.deps.wait = () => {
      during.world.on = false;
      return Promise.resolve();
    };
    await authSubmit(during.deps);
    expect(during.log).toEqual(['submit', 'succeeded', 'begin']);
  });
  it('a fault after the answer (the cache, the route) clears the hint, is logged, and opens sign in with the trouble notice (C3, R2)', async () => {
    const s = screen(signin);
    s.deps.signedIn = () => {
      s.log.push('signedIn');
      throw new TypeError('router.replace is not a function');
    };
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    await expect(authSubmit(s.deps)).resolves.toBeUndefined();
    expect(s.log).toEqual([
      'submit',
      'succeeded',
      'begin',
      'wait 400',
      'signedIn',
      'calledOff',
      'clearSession',
      'faulted',
    ]);
    // The same when the route change fails where no catch can see it (inside the router, later): the screen
    // is still there after the wait, which is the fault.
    const stuck = screen(signin);
    stuck.deps.signedIn = () => {
      stuck.log.push('signedIn');
    };
    await authSubmit(stuck.deps);
    expect(stuck.log).toEqual([
      'submit',
      'succeeded',
      'begin',
      'wait 400',
      'signedIn',
      'wait 8000',
      'calledOff',
      'clearSession',
      'faulted',
    ]);
    // One clock for the route change and the hand-off: a screen still showing after 8 s is not a fault while
    // its panel is on the way to Today, which ends by itself.
    const flying = screen(signin);
    flying.deps.signedIn = () => {
      flying.log.push('signedIn');
    };
    flying.deps.leaving = () => true;
    await authSubmit(flying.deps);
    expect(flying.log.slice(-2)).toEqual(['signedIn', 'wait 8000']);
    expect(stuck.world.state).toMatchObject({ phase: 'idle', notice: { icon: 'warn' } });
    expect(s.world.state).toMatchObject({
      view: 'signin',
      phase: 'idle',
      notice: { icon: 'warn', text: 'GymOS is having trouble. Try again in a minute.' },
    });
    expect(console.error).toHaveBeenCalledWith(
      '[auth.signin] failed after its answer',
      expect.objectContaining({ operation: 'auth.signin' }),
    );
    expect(JSON.stringify(vi.mocked(console.error).mock.calls)).not.toContain('correct-horse');
  });
  it('a failed confirm clears the session hint; a failed sign-up start does not (C5)', async () => {
    const onCode = typed(
      authReduce(initialAuthState('signup'), {
        type: 'next',
        email: 'coach@example.com',
        fine: true,
        from: 'signup',
      }),
      { code: '123456' },
    );
    const c = screen(onCode);
    c.api.signupCoachConfirm.mockRejectedValue(new ApiError(401, 'OTP_INVALID', 't'));
    await authSubmit(c.deps);
    expect(c.log).toEqual(['submit', 'clearSession', 'failed']);
    const d = screen(
      typed(initialAuthState('signup'), {
        name: 'S',
        email: 'coach@example.com',
        phone: '+923000000000',
        password: 'correct-horse',
      }),
    );
    d.api.signupCoachStart.mockRejectedValue(new ApiError(409, 'EMAIL_TAKEN', 't'));
    await authSubmit(d.deps);
    expect(d.log).toEqual(['submit', 'failed']);
  });
});

describe('resend (auth 5.7)', () => {
  const code = authReduce(typed(initialAuthState('forgot'), { email: 'coach@example.com' }), {
    type: 'next',
    email: 'coach@example.com',
    fine: true,
    from: 'forgot',
  });
  it('on the reset step asks for the forgot request again, then says a new code is on its way', async () => {
    const s = screen(code);
    await authResend(s.deps);
    expect(s.api.forgotPassword).toHaveBeenCalledWith('coach@example.com', 'person');
    expect(s.human.mock.calls).toEqual([['forgot']]);
    expect(s.log).toEqual(['resend', 'resent']);
  });
  it('two presses in one frame send one request (C4)', async () => {
    const s = screen(code);
    const pending = later<unknown>();
    s.api.forgotPassword.mockReturnValue(pending.promise);
    const first = authResend(s.deps);
    await authResend(s.deps);
    expect(s.api.forgotPassword).toHaveBeenCalledTimes(1);
    pending.resolve({ ok: true });
    await first;
    expect(s.deps.resendBusy.current).toBe(false);
  });
  it('an answer that arrives after the coach went back to sign in changes nothing', async () => {
    const s = screen(code);
    const pending = later<unknown>();
    s.api.forgotPassword.mockReturnValue(pending.promise);
    const run = authResend(s.deps);
    s.deps.dispatch({ type: 'go', view: 'signin', fine: true });
    const left = s.world.state;
    pending.reject(new ApiError(500, 'X', 't'));
    await run;
    expect(s.world.state).toBe(left);
    expect(s.log).toEqual(['resend', 'go']);
  });
});

describe('the check that a person is there', () => {
  const required = new ApiError(403, 'HUMAN_CHECK_REQUIRED', 't');
  const forgot = typed(initialAuthState('forgot'), { email: 'coach@example.com' });
  const signup = typed(initialAuthState('signup'), {
    name: 'New Coach',
    email: 'new@example.com',
    phone: '+923001112233',
    password: 'correct-horse',
  });

  it('goes with a sign-up and a forgotten password', async () => {
    const s = screen(signup);
    await authSubmit(s.deps);
    expect(s.human.mock.calls).toEqual([['signup']]);
    expect(s.api.signupCoachStart).toHaveBeenCalledWith(
      expect.objectContaining({ email: 'new@example.com', humanToken: 'person' }),
    );
    const f = screen(forgot);
    await authSubmit(f.deps);
    expect(f.human.mock.calls).toEqual([['forgot']]);
    expect(f.api.forgotPassword).toHaveBeenCalledWith('coach@example.com', 'person');
  });

  it('sends nothing in its place where the check is off', async () => {
    const s = screen(signup);
    s.human.mockResolvedValue(undefined);
    await authSubmit(s.deps);
    const presentToken: unknown = expect.anything();
    expect(s.api.signupCoachStart).toHaveBeenCalledWith(
      expect.not.objectContaining({ humanToken: presentToken }),
    );
  });

  it('is asked at sign-in only when the server wants it, and the sign-in then goes on', async () => {
    const plain = screen(signin);
    await authSubmit(plain.deps);
    expect(plain.human).not.toHaveBeenCalled();
    const s = screen(signin);
    s.api.login.mockRejectedValueOnce(required);
    await authSubmit(s.deps);
    expect(s.human.mock.calls).toEqual([['signin', true]]);
    expect(s.api.login.mock.calls).toEqual([
      ['coach@example.com', 'correct-horse'],
      ['coach@example.com', 'correct-horse', 'person'],
    ]);
    expect(s.log).toContain('signedIn');
  });

  it('is asked once more when the app did not know the server wants it', async () => {
    const s = screen(forgot);
    s.human.mockResolvedValueOnce(undefined);
    s.api.forgotPassword.mockRejectedValueOnce(required);
    await authSubmit(s.deps);
    expect(s.human.mock.calls).toEqual([['forgot'], ['forgot', true]]);
    expect(s.api.forgotPassword.mock.calls.at(-1)).toEqual(['coach@example.com', 'person']);
    expect(s.world.state.view).toBe('reset');
  });

  it('is not asked again when the server still wants it after an answer', async () => {
    const s = screen(forgot);
    s.api.forgotPassword.mockRejectedValue(required);
    await authSubmit(s.deps);
    expect(s.api.forgotPassword).toHaveBeenCalledOnce();
    expect(s.world.state.phase).toBe('idle');
    expect(s.world.state.notice).not.toBeNull();
  });

  it('that fails makes no call, says so and keeps what was typed', async () => {
    const s = screen(forgot);
    s.human.mockRejectedValue(new HumanCheckError('300010'));
    await authSubmit(s.deps);
    expect(s.api.forgotPassword).not.toHaveBeenCalled();
    expect(s.world.state.notice?.text).toBe("We couldn't check that you're a person. Try again.");
    expect(s.world.state.values.email).toBe('coach@example.com');
    expect(s.world.state.phase).toBe('idle');
  });
});
