import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@gymos/contracts';
import { authResend, authSubmit, type AuthFlowDeps } from './auth-flow';
import { authReduce, initialAuthState, type AuthAction, type AuthState } from './auth-state';

vi.mock('@gymos/ui', () => ({}));
vi.spyOn(console, 'warn').mockImplementation(() => undefined);

const tokens = { accessToken: 't', expiresIn: 1, me: { id: 'u' } } as never;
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
    login: vi.fn(() => Promise.resolve(tokens)),
    signupCoachStart: vi.fn(() => Promise.resolve({ ok: true })),
    signupCoachConfirm: vi.fn(() => Promise.resolve(tokens)),
    signupCoachResend: vi.fn(() => Promise.resolve({ ok: true })),
    forgotPassword: vi.fn(() => Promise.resolve({ ok: true })),
    resetPassword: vi.fn(() => Promise.resolve({ ok: true })),
  };
  const rememberEmail = vi.fn();
  const deps: AuthFlowDeps = {
    api,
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
  return { world, log, api, deps, rememberEmail };
};
const typed = (state: AuthState, values: Record<string, string>) =>
  Object.entries(values).reduce(
    (s, [field, value]) => authReduce(s, { type: 'edit', field: field as 'email', value }),
    state,
  );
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
      return Promise.resolve(tokens);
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
    expect(s.log).toEqual(['submit', 'succeeded', 'begin', 'wait 700', 'signedIn', 'wait 8000']);
    expect(s.rememberEmail).not.toHaveBeenCalled();
    // The reset goes through, the sign-in after it does not: on to sign in, and the reset form shows no failure.
    const t = screen(reset);
    t.api.login.mockRejectedValue(new ApiError(500, 'X', 't'));
    await authSubmit(t.deps);
    expect(t.log).toEqual(['submit', 'clearSession', 'resetSignedOut']);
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
    const pending = later<typeof tokens>();
    s.api.login.mockReturnValue(pending.promise);
    const first = authSubmit(s.deps);
    await authSubmit(s.deps);
    expect(s.api.login).toHaveBeenCalledTimes(1);
    pending.resolve(tokens);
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
    s.api.signupCoachStart.mockReturnValue(pending.promise as never);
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
    const pending = later<typeof tokens>();
    s.api.login.mockReturnValue(pending.promise);
    const run = authSubmit(s.deps);
    s.world.on = false;
    pending.resolve(tokens);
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
    expect(s.api.forgotPassword).toHaveBeenCalledWith('coach@example.com');
    expect(s.log).toEqual(['resend', 'resent']);
  });
  it('two presses in one frame send one request (C4)', async () => {
    const s = screen(code);
    const pending = later<unknown>();
    s.api.forgotPassword.mockReturnValue(pending.promise as never);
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
    s.api.forgotPassword.mockReturnValue(pending.promise as never);
    const run = authResend(s.deps);
    s.deps.dispatch({ type: 'go', view: 'signin', fine: true });
    const left = s.world.state;
    pending.reject(new ApiError(500, 'X', 't'));
    await run;
    expect(s.world.state).toBe(left);
    expect(s.log).toEqual(['resend', 'go']);
  });
});
