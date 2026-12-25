import type { GdGoPhase } from '@gymos/ui';
import {
  AUTH_BUTTON,
  AUTH_CHECK_NEEDED,
  AUTH_EMAIL_FORGOTTEN,
  AUTH_FIELDS,
  AUTH_NEW_CODE,
  AUTH_SENTENCE,
  AUTH_SIGNED_OUT_UNCONFIRMED,
  AUTH_SUCCESS,
  authDirection,
  authProblems,
  authValidate,
  type AuthErrors,
  type AuthField,
  type AuthValues,
  type AuthView,
} from './auth-copy';
import { AUTH_TROUBLE, type AuthNotice, type AuthOutcome } from './auth-outcomes';

/** Something said once, or a focus asked for once: `n` goes up so the same words or target fire again. */
type Once<T> = { n: number } & T;

export type AuthState = {
  view: AuthView;
  direction: 1 | -1;
  values: AuthValues;
  errors: AuthErrors;
  notice: AuthNotice | null;
  phase: GdGoPhase;
  /** The primary reads "Try again" (after no answer, until an edit). */
  retry: boolean;
  /** The address that follows the coach between contents and fills the info line (7.6). */
  email: string;
  remember: boolean;
  remembered: string;
  /** The sign-up details as sent, for "Edit details" and a duplicate found at confirm. */
  details: AuthValues | null;
  shake: Once<{ field: AuthField | null }>;
  resending: boolean;
  checking: boolean;
  passwordSaved: boolean;
  /** "A new code is on its way.", under the cells until an error replaces it or the form is left (5.7). */
  codeHelper: string | undefined;
  /** A reset has succeeded: the sentence on the sky says so (7.8). */
  done: boolean;
  focus: Once<{ target: AuthField | 'panel' | null }>;
  live: Once<{ text: string }>;
  alert: Once<{ text: string }>;
};

export type AuthAction =
  | { type: 'edit'; field: AuthField; value: string }
  | { type: 'remember'; on: boolean }
  | { type: 'forgetEmail' }
  | { type: 'submit' }
  /** `from` on an answer is the content the request was made from: an answer for another content is dropped. */
  | { type: 'failed'; outcome: AuthOutcome; from: AuthView }
  /** The reset went through but the sign-in after it did not: on to sign in, with the email and a notice. */
  | { type: 'resetSignedOut'; fine: boolean; from: AuthView }
  | { type: 'passwordSaved'; from: AuthView }
  /**
   * The call succeeded and the next step follows: details to code, forgot to reset. It carries what was
   * sent (the address, and the sign-up details), not what the fields hold now: a coach may have edited
   * them while the request waited, and the code went to the address that was sent.
   */
  | { type: 'next'; email: string; fine: boolean; details?: AuthValues; from: AuthView }
  | { type: 'succeeded'; from: AuthView }
  /** The app itself failed after a successful answer: the form opens again with the trouble notice. */
  | { type: 'faulted'; fine: boolean; from: AuthView }
  /** `fine`: a pointer device, where the first input takes focus; on touch the panel does. `keep`: "Edit details". */
  | { type: 'go'; view: AuthView; fine: boolean; keep?: boolean }
  /** What was typed in secret is dropped: the password, the code, the kept sign-up details (the hand-off, 7.9). */
  | { type: 'forget' }
  /** A line for the polite region that is not the form's own: Today's, when the hand-off starts (7.9). */
  | { type: 'say'; text: string }
  | { type: 'check'; shown: boolean; heldFocus: boolean }
  | { type: 'resend' }
  | { type: 'resent'; from: AuthView };

const EMPTY: AuthValues = { name: '', email: '', phone: '', password: '', joinCode: '', code: '' };

/** `unconfirmedSignOut`: sign in opens with the notice that the server's session may not have ended. */
export const initialAuthState = (
  view: AuthView,
  unconfirmedSignOut = false,
  remembered = '',
): AuthState => {
  const said = unconfirmedSignOut && view === 'signin';
  return {
    view,
    direction: 1,
    values: view === 'signin' ? { ...EMPTY, email: remembered } : EMPTY,
    errors: {},
    notice: said ? { icon: 'warn', text: AUTH_SIGNED_OUT_UNCONFIRMED } : null,
    phase: 'idle',
    retry: false,
    email: remembered,
    remember: remembered !== '',
    remembered,
    details: null,
    shake: { field: null, n: 0 },
    resending: false,
    checking: false,
    passwordSaved: false,
    codeHelper: undefined,
    done: false,
    focus: { target: null, n: 0 },
    live: { text: '', n: 0 },
    alert: said ? { text: AUTH_SIGNED_OUT_UNCONFIRMED, n: 1 } : { text: '', n: 0 },
  };
};

const say = (s: AuthState, text: string) => ({ text, n: s.live.n + 1 });
const shout = (s: AuthState, text: string) => ({ text, n: s.alert.n + 1 });
const focus = (s: AuthState, target: AuthField | 'panel') => ({ target, n: s.focus.n + 1 });

export const authFirstEmpty = (view: AuthView, values: AuthValues): AuthField | undefined =>
  AUTH_FIELDS[view].find((f) => values[f] === '') ?? AUTH_FIELDS[view][0];

const leavesRemembered = (s: AuthState, email: string): boolean =>
  s.remembered !== '' &&
  email.trim() !== s.remembered &&
  (s.view === 'signin' ? s.values.email.trim() : s.email) === s.remembered;

/** The arriving content starts fresh; the email follows the coach, except into sign-up (7.6). */
const arrive = (
  s: AuthState,
  view: AuthView,
  { fine, values, email = s.email }: { fine: boolean; values?: AuthValues; email?: string },
): AuthState => {
  const next = values ?? { ...EMPTY, email: view === 'signup' ? '' : email };
  const first = authFirstEmpty(view, next) ?? 'panel';
  return {
    ...s,
    view,
    direction: authDirection(s.view, view),
    values: next,
    errors: {},
    notice: null,
    phase: 'idle',
    retry: false,
    email,
    // The details hold a password: they are kept only while the coach is on sign-up or its code step.
    details: view === 'signup' || view === 'code' ? s.details : null,
    resending: false,
    checking: false,
    passwordSaved: false,
    codeHelper: undefined,
    focus: focus(s, fine ? first : 'panel'),
    live: say(s, AUTH_SENTENCE[view]),
  };
};

const NEXT: Partial<Record<AuthView, AuthView>> = { signup: 'code', forgot: 'reset' };

const fail = (s: AuthState, outcome: AuthOutcome): AuthState => {
  const idle = { ...s, phase: 'idle' as const, resending: false };
  if (outcome.kind === 'notice')
    return {
      ...idle,
      notice: outcome.notice,
      retry: outcome.retry,
      alert: shout(s, outcome.notice.text),
    };
  if (outcome.kind === 'details') {
    if (s.details === null) throw new Error('auth: a details answer with no details kept');
    const back = arrive(idle, 'signup', { fine: true, values: s.details });
    return {
      ...back,
      errors: { [outcome.field]: outcome.message },
      focus: focus(s, outcome.field),
      alert: shout(s, outcome.message),
    };
  }
  return {
    ...idle,
    errors: { [outcome.field]: outcome.message },
    shake: outcome.shake ? { field: outcome.field, n: s.shake.n + 1 } : s.shake,
    focus: focus(s, outcome.field),
    alert: shout(s, outcome.message),
  };
};

/** The auth screen's state (auth design.md 7.4 to 7.8, 10.4). */
export const AUTH_RESET_SIGN_IN = 'Your password is updated. Sign in with your new password.';

const signInWithNewPassword = (s: AuthState, fine: boolean): AuthState => ({
  ...arrive(s, 'signin', { fine }),
  notice: { icon: 'warn', text: AUTH_RESET_SIGN_IN },
  alert: shout(s, AUTH_RESET_SIGN_IN),
});

export const authMayLeave = (s: AuthState): boolean =>
  s.phase === 'idle' || (s.phase === 'waiting' && s.checking && !s.resending);

export const authReduce = (s: AuthState, a: AuthAction): AuthState => {
  // A late answer for a content the coach has left changes nothing.
  if ('from' in a && a.from !== s.view) return s;
  switch (a.type) {
    case 'edit': {
      // After success the panel takes no input (7.8).
      if (s.phase === 'success') return s;
      // Withdraws this field's own error and nothing else: no focus move, no alert, no replay (7.7).
      const { [a.field]: _own, ...errors } = s.errors;
      const left = a.field === 'email' && leavesRemembered(s, a.value);
      return {
        ...s,
        ...(left ? { remember: false } : {}),
        ...(left || (a.field === 'email' && a.value.trim() === '') ? { email: '' } : {}),
        values: { ...s.values, [a.field]: a.value },
        errors,
        retry: false,
      };
    }
    case 'remember':
      return s.phase === 'idle' ? { ...s, remember: a.on } : s;
    case 'forgetEmail': {
      if (s.phase !== 'idle') return s;
      return {
        ...s,
        values: { ...s.values, email: '', password: '' },
        errors: {},
        retry: false,
        email: '',
        remember: false,
        remembered: '',
        focus: focus(s, 'email'),
        live: say(s, AUTH_EMAIL_FORGOTTEN),
      };
    }
    case 'submit': {
      if (s.phase !== 'idle') return s;
      const errors = authValidate(s.view, s.values);
      const first = AUTH_FIELDS[s.view].find((f) => errors[f] !== undefined);
      if (first !== undefined)
        return {
          ...s,
          notice: null,
          errors,
          focus: focus(s, first),
          alert: shout(s, authProblems(s.view, errors)),
        };
      return {
        ...s,
        notice: null,
        errors: {},
        retry: false,
        phase: 'waiting',
        live: say(s, AUTH_BUTTON[s.view].waiting),
      };
    }
    case 'failed':
      return fail(s, a.outcome);
    case 'next': {
      const view = NEXT[s.view];
      if (view === undefined) throw new Error(`auth: ${s.view} has no next step`);
      const next = arrive(s, view, { fine: a.fine, email: a.email });
      return a.details === undefined ? next : { ...next, details: a.details };
    }
    case 'succeeded': {
      const words = AUTH_SUCCESS[s.view];
      if (words === undefined) throw new Error(`auth: ${s.view} does not sign in`);
      return {
        ...s,
        phase: 'success',
        details: null,
        done: s.view === 'reset',
        live: say(s, words),
      };
    }
    case 'say':
      return { ...s, live: say(s, a.text) };
    case 'check':
      if (a.shown === s.checking && !a.heldFocus) return s;
      return {
        ...s,
        checking: a.shown,
        ...(a.shown ? { live: say(s, AUTH_CHECK_NEEDED) } : {}),
        ...(a.heldFocus ? { focus: focus(s, 'panel') } : {}),
      };
    case 'forget':
      return { ...s, values: { ...s.values, password: '', code: '' }, details: null };
    case 'go': {
      if (!authMayLeave(s) || a.view === s.view) return s;
      if (s.passwordSaved && a.view === 'signin') return signInWithNewPassword(s, a.fine);
      const typed = AUTH_FIELDS[s.view].includes('email') ? s.values.email.trim() : '';
      return arrive(s, a.view, {
        fine: a.fine,
        email: typed === '' ? s.email : typed,
        ...(a.keep === true && s.details !== null ? { values: { ...s.details, code: '' } } : {}),
      });
    }
    case 'faulted': {
      // On a code step the one-time code is already spent, so the form cannot be sent again: on to sign in,
      // the email carried, as after a reset that cannot sign in. On sign in the form opens again as it is.
      const next = s.view === 'signin' ? s : arrive(s, 'signin', { fine: a.fine });
      const answered = s.view === 'signin' && s.phase === 'success';
      return {
        ...next,
        ...(answered ? { remembered: s.remember ? s.values.email.trim() : '' } : {}),
        phase: 'idle',
        resending: false,
        retry: false,
        done: false,
        notice: { icon: 'warn', text: AUTH_TROUBLE },
        alert: shout(s, AUTH_TROUBLE),
      };
    }
    case 'passwordSaved':
      return { ...s, passwordSaved: true };
    case 'resetSignedOut':
      return signInWithNewPassword(s, a.fine);
    case 'resend':
      return s.phase !== 'idle' || s.resending ? s : { ...s, resending: true };
    case 'resent':
      return {
        ...s,
        resending: false,
        // Every error in the form is withdrawn, a notice included (5.7).
        errors: {},
        notice: null,
        values: { ...s.values, code: '' },
        codeHelper: AUTH_NEW_CODE,
        live: say(s, AUTH_NEW_CODE),
        focus: focus(s, 'code'),
      };
  }
};

/**
 * The screen's state in a store the flow can read at any moment (`get`), read by the screen through
 * `useSyncExternalStore`. `useReducer` gives an event only the last render's copy, and on native a press can
 * come before the render of the keystrokes just dispatched (#562). An action that changes nothing notifies no one.
 */
export const createAuthStore = (initial: AuthState) => {
  let state = initial;
  const listeners = new Set<() => void>();
  return {
    get: () => state,
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    dispatch: (action: AuthAction) => {
      const next = authReduce(state, action);
      if (next === state) return;
      state = next;
      listeners.forEach((listener) => listener());
    },
  };
};
