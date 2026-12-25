import { ApiError, isTimeout } from '@gymos/contracts';
import type { AuthField } from './auth-copy';
import { HumanCheckError } from './human-check/human-check-error';

export type AuthOp =
  'signin' | 'signupStart' | 'signupConfirm' | 'signupResend' | 'forgot' | 'reset' | 'resetResend';

/** A failure that belongs to no field (auth design.md 5.4). */
export type AuthNotice = {
  icon: 'off' | 'warn' | 'clock' | 'lock';
  text: string;
  reference?: string;
};

export type AuthOutcome =
  | { kind: 'field'; field: AuthField; message: string; shake: boolean }
  /** Found at confirm, shown back on the details (10.3). */
  | { kind: 'details'; field: AuthField; message: string }
  | { kind: 'notice'; notice: AuthNotice; retry: boolean };

const field = (name: AuthField, message: string, shake = false): AuthOutcome => ({
  kind: 'field',
  field: name,
  message,
  shake,
});
const notice = (icon: AuthNotice['icon'], text: string, retry = false): AuthOutcome => ({
  kind: 'notice',
  notice: { icon, text },
  retry,
});

export const AUTH_NOT_CHECKED = "We couldn't check that you're a person. Try again.";
const HUMAN_CHECK_CODES: ReadonlySet<string> = new Set([
  'HUMAN_CHECK_REQUIRED',
  'HUMAN_CHECK_FAILED',
  'HUMAN_CHECK_UNAVAILABLE',
]);

/** The notice for anything that is not a known answer (10.3). */
export const AUTH_TROUBLE = 'GymOS is having trouble. Try again in a minute.';

const WRONG_CREDENTIALS = field('password', 'Email or password is incorrect.', true);
const WRONG_CODE = "That code doesn't match. Check it and try again.";
const TAKEN = {
  EMAIL_TAKEN: ['email', 'An account with this email already exists.'],
  PHONE_TAKEN: ['phone', 'An account with this phone already exists.'],
} as const;

/**
 * Answers by problem code, per call (10.2, 10.3). `ACCOUNT_LOCKED` (10.4) is not here: its sentence holds
 * the wait the answer carries, so `lockedOut` builds it.
 */
const BY_CODE: Record<AuthOp, Record<string, AuthOutcome>> = {
  signin: { INVALID_CREDENTIALS: WRONG_CREDENTIALS },
  signupStart: {
    EMAIL_TAKEN: field(...TAKEN.EMAIL_TAKEN),
    PHONE_TAKEN: field(...TAKEN.PHONE_TAKEN),
    INVALID_PHONE: field('phone', 'Enter a valid phone number, with the country code.'),
    INVALID_JOIN_CODE: field(
      'joinCode',
      "That join code doesn't match a gym. Check it with your gym.",
    ),
  },
  signupConfirm: {
    OTP_INVALID: field('code', WRONG_CODE, true),
    OTP_EXPIRED: field('code', 'That code has expired. Send a new one.'),
    OTP_LOCKED: field('code', 'Too many wrong codes. Send a new one.'),
    OTP_NOT_FOUND: field('code', 'That code is no longer valid. Send a new one.'),
    EMAIL_TAKEN: { kind: 'details', field: TAKEN.EMAIL_TAKEN[0], message: TAKEN.EMAIL_TAKEN[1] },
    PHONE_TAKEN: { kind: 'details', field: TAKEN.PHONE_TAKEN[0], message: TAKEN.PHONE_TAKEN[1] },
    INVALID_JOIN_CODE: {
      kind: 'details',
      field: 'joinCode',
      message: "That join code doesn't match a gym. Check it with your gym.",
    },
  },
  signupResend: { OTP_NOT_FOUND: field('code', 'That code is no longer valid. Send a new one.') },
  forgot: {},
  reset: {
    OTP_INVALID: field('code', WRONG_CODE, true),
    OTP_EXPIRED: field('code', 'That code has expired. Send a new one.'),
    OTP_LOCKED: field('code', 'Too many wrong codes. Send a new one.'),
    OTP_NOT_FOUND: field('code', 'That code is no longer valid. Send a new one.'),
    // The same answer as a wrong code: it never says whether an account exists.
    USER_NOT_FOUND: field('code', WRONG_CODE, true),
  },
  resetResend: {},
};

/**
 * The lock-out notice (doc 6 state 9, 10.4): the wait in whole minutes rounded up, "1 minute" for the last
 * one, no countdown; "a few minutes" when the answer carries no wait.
 */
const lockedOut = (retryAfterSeconds: number | undefined): AuthOutcome => {
  const minutes =
    retryAfterSeconds !== undefined && retryAfterSeconds > 0
      ? Math.ceil(retryAfterSeconds / 60)
      : null;
  const wait =
    minutes === null ? 'a few minutes' : minutes === 1 ? '1 minute' : `${minutes} minutes`;
  return notice(
    'lock',
    `Sign-in is paused for this account after too many attempts. Try again in ${wait}, or reset your password.`,
  );
};

const RESENDS: readonly AuthOp[] = ['signupResend', 'resetResend'];

/**
 * No response arrived (offline, refused, DNS, timeout). A failed fetch rejects with a TypeError whose words
 * are the engine's: "Failed to fetch" (Chromium), "Load failed" (Safari), "NetworkError when attempting to
 * fetch resource." (Firefox), "Network request failed" (React Native); Expo's native fetch rejects with
 * FetchError, "fetch failed: …" (expo/src/winter/fetch/FetchErrors.ts). Also React Native's "Network request timed out",
 * Chromium's "network error" when the body's stream breaks, and older Safari's "The network connection was
 * lost." and "The Internet connection appears to be offline.". Any other TypeError is a fault of
 * the app and must not read as a lost connection.
 */
const FETCH_FAILED =
  /^(Failed to fetch|Load failed|NetworkError when attempting to fetch|Network request failed|Network request timed out|network error$|The network connection was lost|The Internet connection appears to be offline)/;
const noAnswer = (error: unknown): boolean =>
  isTimeout(error) ||
  (error instanceof Error &&
    (error.message.startsWith('fetch failed: ') ||
      (error instanceof TypeError && FETCH_FAILED.test(error.message))));

/**
 * What the coach reads after a failed auth call (auth design.md 6, 10.2, 10.3), and a log line with the
 * operation, status and problem code. It only gets the error, so nothing that was typed can reach the log.
 */
export const describeAuthFailure = (op: AuthOp, error: unknown): AuthOutcome => {
  const api = error instanceof ApiError ? error : null;
  console.warn(`[auth.${op}] failed`, {
    operation: `auth.${op}`,
    status: api?.status ?? null,
    code: api?.code ?? null,
    cause: error,
  });
  if (error instanceof HumanCheckError || (api !== null && HUMAN_CHECK_CODES.has(api.code)))
    return notice('warn', AUTH_NOT_CHECKED);
  if (noAnswer(error))
    return notice('off', "Can't reach GymOS. Check your connection.", op === 'signin');
  if (op === 'signin' && api?.code === 'ACCOUNT_LOCKED') return lockedOut(api.retryAfterSeconds);
  const known = api === null ? undefined : BY_CODE[op][api.code];
  if (known !== undefined) return known;
  if (api?.status === 401 && op === 'signin') return WRONG_CREDENTIALS;
  if (api?.status === 429)
    return notice(
      'clock',
      op === 'signin'
        ? 'Too many sign-in attempts. Try again in a few minutes.'
        : 'Too many attempts. Try again in a few minutes.',
    );
  if (RESENDS.includes(op)) return notice('warn', "We couldn't send a new code. Try again.");
  if (api?.status === 422 || api?.code === 'INVALID_PAYLOAD')
    return notice('warn', "Something in the form wasn't accepted. Check it and try again.");
  const requestId = api?.requestId?.trim();
  return {
    kind: 'notice',
    notice: {
      icon: 'warn',
      text: AUTH_TROUBLE,
      ...(requestId ? { reference: `Reference: ${requestId}` } : {}),
    },
    retry: false,
  };
};
