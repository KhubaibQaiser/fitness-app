import { ApiError, type AuthTokens, type SignupCoachStartInput } from '@gymos/contracts';
import { authValidate, type AuthView } from './auth-copy';
import { describeAuthFailure, type AuthOp } from './auth-outcomes';
import { AUTH } from './auth-spec';
import type { AuthAction, AuthState } from './auth-state';
import type { HumanAction } from './human-check/turnstile';

/** The calls the screen makes (auth design.md 10.1), as the API client gives them. */
export type AuthApi = {
  login: (email: string, password: string, humanToken?: string) => Promise<AuthTokens>;
  signupCoachStart: (input: SignupCoachStartInput) => Promise<unknown>;
  signupCoachConfirm: (email: string, code: string) => Promise<AuthTokens>;
  signupCoachResend: (email: string) => Promise<unknown>;
  forgotPassword: (email: string, humanToken?: string) => Promise<unknown>;
  resetPassword: (email: string, code: string, newPassword: string) => Promise<unknown>;
};

export type AuthFlowDeps = {
  api: AuthApi;
  human: (action: HumanAction, wanted?: boolean) => Promise<string | undefined>;
  /**
   * The screen's state as it is now, every dispatch applied. Not a render's copy: native batches keystrokes,
   * so a press can arrive before the render that shows them, and that copy would send stale values (#562).
   */
  state: () => AuthState;
  dispatch: (action: AuthAction) => void;
  /** One request at a time: a second Enter in the same frame finds this set. */
  busy: { current: boolean };
  /** The same for "Resend code": two presses in one frame send one request. */
  resendBusy: { current: boolean };
  /**
   * Taken when a request starts; the function it returns says whether its answer may still be used: the
   * screen is mounted and still on the content the request was made from.
   */
  guard: () => () => boolean;
  pointerFine: () => boolean;
  wait: (ms: number) => Promise<void>;
  /** The app failed after a good answer: a hand-off that had begun is called off, its panel put back. */
  callOff: () => void;
  /** The screen is on its way out by itself (the hand-off's move), so its still showing is no fault. */
  leaving: () => boolean;
  rememberEmail: (email: string) => void;
  /** Clears the stored "signed in" hint. Called only where a session could have been set. */
  clearSession: () => void;
  /** The answer was good, before the check draws: where Today's route can load under the screen, it starts now (O200). */
  begin: (tokens: AuthTokens) => void;
  /** After the hold: the session begins, or, where it began with `begin`, the hand-off into Today starts (7.9). */
  signedIn: (tokens: AuthTokens) => void;
};

const OP: Record<AuthView, AuthOp> = {
  signin: 'signin',
  signup: 'signupStart',
  code: 'signupConfirm',
  forgot: 'forgot',
  reset: 'reset',
};
/** The calls that answer with a session, so a failure may have left a stale hint behind. */
const SIGNS_IN: readonly AuthView[] = ['signin', 'code'];

const askedForPerson = async <T>(
  d: AuthFlowDeps,
  action: HumanAction,
  call: (humanToken?: string) => Promise<T>,
  humanToken?: string,
): Promise<T> => {
  try {
    return await (humanToken === undefined ? call() : call(humanToken));
  } catch (error) {
    const wanted = error instanceof ApiError && error.code === 'HUMAN_CHECK_REQUIRED';
    if (!wanted || humanToken !== undefined) throw error;
    const answer = await d.human(action, true);
    if (answer === undefined) throw error;
    return await call(answer);
  }
};

const signIn = (d: AuthFlowDeps, email: string, password: string): Promise<AuthTokens> =>
  askedForPerson(d, 'signin', (...humanToken) => d.api.login(email, password, ...humanToken));

const forgot = async (d: AuthFlowDeps, email: string): Promise<unknown> =>
  await askedForPerson(
    d,
    'forgot',
    (...humanToken) => d.api.forgotPassword(email, ...humanToken),
    await d.human('forgot'),
  );

/**
 * Submit (auth design.md 7.4, 7.5, 7.8). Every field is checked first and no call is made with problems. The
 * address used after the call is the one that was sent. Success: the check draws, then after 400 ms (700 ms
 * after a reset) the session begins. A reset that goes through and then cannot sign in moves on to sign in.
 */
export const authSubmit = async (d: AuthFlowDeps): Promise<void> => {
  const state = d.state();
  if (d.busy.current || state.phase !== 'idle') return;
  d.dispatch({ type: 'submit' });
  const { view: from, values } = state;
  if (Object.keys(authValidate(from, values)).length > 0) return;
  d.busy.current = true;
  const still = d.guard();
  const email = values.email.trim();
  let tokens: AuthTokens | null = null;
  // Only the API's answers are inside the `try`: a fault of the app is not shown as a failed call.
  let next = false;
  try {
    if (from === 'signin') tokens = await signIn(d, email, values.password);
    else if (from === 'signup') {
      const joinCode = values.joinCode.trim();
      await askedForPerson(
        d,
        'signup',
        (humanToken) =>
          d.api.signupCoachStart({
            name: values.name.trim(),
            email,
            phone: values.phone.trim(),
            password: values.password,
            ...(joinCode.length > 0 ? { joinCode } : {}),
            ...(humanToken === undefined ? {} : { humanToken }),
          }),
        await d.human('signup'),
      );
      next = true;
    } else if (from === 'code') tokens = await d.api.signupCoachConfirm(state.email, values.code);
    else if (from === 'forgot') {
      await forgot(d, email);
      next = true;
    } else {
      await d.api.resetPassword(state.email, values.code, values.password);
      d.dispatch({ type: 'passwordSaved', from });
      try {
        tokens = await signIn(d, state.email, values.password);
      } catch (error) {
        // The password is changed and the code is spent: the reset form can do nothing more. Logged as a sign-in failure.
        describeAuthFailure('signin', error);
        d.clearSession();
        if (still()) d.dispatch({ type: 'resetSignedOut', fine: d.pointerFine(), from });
        return;
      }
    }
  } catch (error) {
    if (SIGNS_IN.includes(from)) d.clearSession();
    const outcome = describeAuthFailure(OP[from], error);
    if (still()) d.dispatch({ type: 'failed', outcome, from });
    return;
  } finally {
    d.busy.current = false;
  }
  // Outside the `try`: a fault from here on is a fault of the app, not an answer of the API.
  if (next) {
    if (still())
      d.dispatch({
        type: 'next',
        email,
        fine: d.pointerFine(),
        ...(from === 'signup' ? { details: values } : {}),
        from,
      });
    return;
  }
  if (tokens === null || !still()) return;
  try {
    d.dispatch({ type: 'succeeded', from });
    if (from === 'signin') d.rememberEmail(state.remember ? email : '');
    d.begin(tokens);
    await d.wait(from === 'reset' ? AUTH.leaveMs.reset : AUTH.leaveMs.default);
    if (!still()) return;
    d.signedIn(tokens);
    await d.wait(AUTH.leaveGiveUpMs);
    // Still showing and not on its way out (the hand-off's move ends by itself): the route change failed.
    if (still() && !d.leaving())
      throw new Error('auth: the screen is still showing after the session began');
  } catch (cause) {
    // The answer was good and the app then failed (the cache, the route change). It gets only the fault, so
    // nothing that was typed can reach the log; the form opens again so the coach can retry.
    console.error(`[auth.${OP[from]}] failed after its answer`, {
      operation: `auth.${OP[from]}`,
      cause,
    });
    // A hand-off that had begun is called off, and the session it began must not stay.
    d.callOff();
    d.clearSession();
    d.dispatch({ type: 'faulted', fine: d.pointerFine(), from });
  }
};

/** "Resend code" (5.7): the sign-up resend on the code step, the forgot request again on the reset step. */
export const authResend = async (d: AuthFlowDeps): Promise<void> => {
  const state = d.state();
  if (d.resendBusy.current || state.phase !== 'idle' || state.resending) return;
  const from = state.view;
  if (from !== 'code' && from !== 'reset') throw new Error(`auth: ${from} has no code to resend`);
  d.resendBusy.current = true;
  d.dispatch({ type: 'resend' });
  const still = d.guard();
  try {
    await (from === 'code' ? d.api.signupCoachResend(state.email) : forgot(d, state.email));
  } catch (error) {
    const outcome = describeAuthFailure(from === 'code' ? 'signupResend' : 'resetResend', error);
    if (still()) d.dispatch({ type: 'failed', outcome, from });
    return;
  } finally {
    d.resendBusy.current = false;
  }
  if (still()) d.dispatch({ type: 'resent', from });
};
