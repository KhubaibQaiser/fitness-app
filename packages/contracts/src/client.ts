import { SESSION_HINT_COOKIE, TOKEN_TRANSPORT_BODY, TOKEN_TRANSPORT_HEADER } from '@gymos/core';
import type * as T from './types';

/**
 * Typed API client — the ONLY http transport feature code may use
 * (raw fetch is lint-banned in packages/app).
 *
 * Web (default): relative URLs; the HttpOnly `gymos_access` and `gymos_refresh` cookies carry the
 * session. Web never holds a token in JavaScript and sends no `Authorization` header (ADR-0029 Z2);
 * the API sends it no token in a body (Z1). The readable `gymos_hint` cookie tells it when to refresh.
 * Mobile: call `configureApiClient` with an absolute `baseUrl` and secure-store
 * backed token getters/setters; it sends the body-transport header to get its tokens in bodies.
 */

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    readonly title: string,
    readonly detail?: string,
    /** The server's reference for this request (problem body `requestId`), when it sent one. */
    readonly requestId?: string,
    /** Whole seconds to wait before trying again, when the problem body carries one. */
    readonly retryAfterSeconds?: number,
    /** A validation failure's fields (422), each with a JSON pointer such as `#/clientId`. */
    readonly errors?: readonly { pointer: string; detail: string }[],
  ) {
    super(`${code}: ${title}`);
  }
}

/** The web session hint cookie (ADR-0029 Decision 1). Page script can read and write it. */
export { SESSION_HINT_COOKIE };

/** Expiries in epoch seconds, or the client-written `signed-out` marker. */
export type SessionHint =
  { kind: 'session'; accessExp: number; sessionExp: number } | { kind: 'signed-out' };

/**
 * Parse `gymos_hint` out of a cookie string (`document.cookie` on web). Returns null when the
 * cookie is absent or malformed: no hint, so the API decides as usual.
 */
export const readSessionHint = (cookieString: string): SessionHint | null => {
  const prefix = `${SESSION_HINT_COOKIE}=`;
  const entry = cookieString
    .split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(prefix));
  if (entry === undefined) return null;
  const value = entry.slice(prefix.length);
  if (value === 'signed-out') return { kind: 'signed-out' };
  const match = /^(\d{1,12})\.(\d{1,12})$/.exec(value);
  if (match === null) return null;
  return { kind: 'session', accessExp: Number(match[1]), sessionExp: Number(match[2]) };
};

/** A hint is live when it holds timestamps and `sessionExp` is still in the future. */
export const isSessionHintLive = (hint: SessionHint | null, nowMs: number): boolean =>
  hint?.kind === 'session' && hint.sessionExp * 1000 > nowMs;

/** This browser's hint; null where there is no `document` (native, server render) or no hint. */
export const currentSessionHint = (): SessionHint | null =>
  typeof document === 'undefined' ? null : readSessionHint(document.cookie);

/** A random request key, with a fallback where `crypto.randomUUID` is missing (an insecure origin). */
export const uuid = (): string =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;

type ClientConfig = {
  baseUrl: string;
  clientPlatform: 'web' | 'mobile';
  /** Native only: the current access token (Bearer), or null. Web never reads it. */
  getAccessToken?: () => string | null | Promise<string | null>;
  /** Native only: persist a new access token (or clear with null). Web never writes one. */
  setAccessToken?: (token: string | null) => void | Promise<void>;
  /** Native only: the raw refresh token (web uses the HttpOnly cookie). */
  getRefreshToken?: () => string | null | Promise<string | null>;
  /** Native only: persist the refresh token. */
  setRefreshToken?: (token: string | null) => void | Promise<void>;
  /** Called once after a hard auth failure (refresh also failed). */
  onAuthFailure?: () => void;
};

let config: ClientConfig = { baseUrl: '', clientPlatform: 'web' };

export const configureApiClient = (next: Partial<ClientConfig>): void => {
  config = { ...config, ...next };
};

export const getApiClientConfig = (): Readonly<ClientConfig> => config;

const isNative = (): boolean => config.clientPlatform === 'mobile';

/** The Bearer token to send: native only. */
const bearerToken = async (): Promise<string | null> =>
  isNative() ? ((await config.getAccessToken?.()) ?? null) : null;

/**
 * Headers on every call. Native also asks for its tokens in response bodies (ADR-0029 Z1); web
 * never does, so the API sends web no token.
 */
const platformHeaders = (): Record<string, string> => ({
  'x-client-version': isNative() ? 'pilot-mobile' : 'pilot-web',
  'x-client-platform': config.clientPlatform,
  ...(isNative() ? { [TOKEN_TRANSPORT_HEADER]: TOKEN_TRANSPORT_BODY } : {}),
});

/**
 * Native sends no cookies: React Native's XMLHttpRequest replays stored Set-Cookie values unless the
 * fetch says `omit`, and a request with a session cookie gets no body tokens (ADR-0029 Z1).
 */
const fetchCredentials = (): RequestCredentials => (isNative() ? 'omit' : 'same-origin');

/** Native keeps the body's tokens; web ignores them, its cookies carry the session. */
const storeTokens = async (data: T.AuthTokens): Promise<void> => {
  if (!isNative()) return;
  if (data.accessToken === undefined) {
    throw new Error('Auth response carried no access token; native must ask for body tokens');
  }
  await config.setAccessToken?.(data.accessToken);
  if (data.refreshToken) await config.setRefreshToken?.(data.refreshToken);
};

const SAVE_KEY_LIFE_MS = 3_600_000;
let unanswered: { save: string; key: string; since: number } | null = null;

const sessionOf = (): number | null => {
  const hint = currentSessionHint();
  return hint?.kind === 'session' ? hint.sessionExp : null;
};

const saveOf = (method: string, path: string, body: unknown): string =>
  JSON.stringify([sessionOf(), method, path, body]);

const saveKeyFor = (save: string): string => {
  const now = Date.now();
  if (unanswered?.save !== save || now - unanswered.since >= SAVE_KEY_LIFE_MS)
    unanswered = { save, key: uuid(), since: now };
  return unanswered.key;
};

const SAYS_NOTHING_ABOUT_THE_FIRST_TRY = [401, 408, 429];

export const mayStillBeSaved = (status: number): boolean =>
  status >= 500 || SAYS_NOTHING_ABOUT_THE_FIRST_TRY.includes(status);

const answered = (key: string | undefined): void => {
  if (unanswered?.key === key) unanswered = null;
};

const clearTokens = async (): Promise<void> => {
  unanswered = null;
  if (!isNative()) return;
  await config.setAccessToken?.(null);
  await config.setRefreshToken?.(null);
};

type RequestOptions = {
  idempotent?: boolean;
  skipAuth?: boolean;
  _retried?: boolean;
  idempotencyKey?: string;
  headers?: Record<string, string>;
  signal?: AbortSignal | undefined;
  limitMs?: number;
  cache?: RequestCache;
};

const REQUEST_LIMIT_MS = 30_000;
const PAST_SERVER_LIMIT_MS = 65_000;

export const requestSignal = ({
  signal,
  limitMs = REQUEST_LIMIT_MS,
}: RequestOptions): AbortSignal => {
  const limit = AbortSignal.timeout(limitMs);
  return signal === undefined ? limit : AbortSignal.any([signal, limit]);
};

export const isTimeout = (error: unknown): boolean =>
  error instanceof Error && error.name === 'TimeoutError';

const NO_ANSWER_FROM_THE_SERVER = [502, 504];

export const isUnanswered = (error: unknown): boolean =>
  !(error instanceof ApiError) || NO_ANSWER_FROM_THE_SERVER.includes(error.status);

const waitWhile = async <T>(work: Promise<T>, signal: AbortSignal | undefined): Promise<T> => {
  if (signal === undefined) return work;
  let stop = (): void => undefined;
  const over = new Promise<never>((_resolve, reject) => {
    stop = () => {
      const reason: unknown = signal.reason;
      reject(reason instanceof Error ? reason : new Error('The call was ended', { cause: reason }));
    };
    if (signal.aborted) stop();
    else signal.addEventListener('abort', stop, { once: true });
  });
  try {
    return await Promise.race([work, over]);
  } finally {
    signal.removeEventListener('abort', stop);
  }
};

const parseProblem = async (response: Response): Promise<T.Problem | null> =>
  (await response.json().catch((error: unknown) => {
    if (isTimeout(error)) throw error;
    return null;
  })) as T.Problem | null;

/** `errors` as the API sends it, or undefined when it is not an array of `{ pointer, detail }` strings. */
const fieldErrorsOf = (value: unknown): { pointer: string; detail: string }[] | undefined =>
  Array.isArray(value) &&
  value.every(
    (e: unknown) =>
      typeof e === 'object' &&
      e !== null &&
      typeof (e as { pointer?: unknown }).pointer === 'string' &&
      typeof (e as { detail?: unknown }).detail === 'string',
  )
    ? (value as { pointer: string; detail: string }[])
    : undefined;

const throwApiError = async (response: Response): Promise<never> => {
  const problem = await parseProblem(response);
  throw new ApiError(
    response.status,
    problem?.code ?? 'UNKNOWN',
    problem?.title ?? response.statusText,
    problem?.detail,
    problem?.requestId,
    problem?.retryAfterSeconds,
    fieldErrorsOf(problem?.errors),
  );
};

/**
 * In-flight refresh promise, shared by every caller in this tab. Without this, N concurrent
 * requests each losing their access token would fire N `/v1/auth/refresh` calls — wasting a
 * refresh-token rotation per extra call and racing the server's reuse detection. Only the first
 * caller performs the network call; everyone else awaits its result.
 */
let inFlightRefresh: Promise<boolean> | null = null;

/** How long a refresh that lost a race waits for the winner's new token to be stored. */
const REFRESH_RACE_RETRY_MS = 250;

/** Web Locks name shared by every tab of the app (ADR-0029 Decision 1). */
const REFRESH_LOCK = 'gymos-refresh';

/** The proactive refresh runs this long before the access token expires. */
const PROACTIVE_LEAD_MS = 60_000;

/**
 * No proactive or pre-request refresh runs this soon after a successful one. A client clock ahead
 * of the server reads every new hint as already due; without this gap it would refresh in a loop.
 * A 401 still refreshes, once per request.
 */
const MIN_REFRESH_GAP_MS = 30_000;

/** When the last refresh succeeded (this tab's clock); 0 before any. */
let lastRefreshAt = 0;

const inRefreshGap = (now: number): boolean => now - lastRefreshAt < MIN_REFRESH_GAP_MS;

/** The hint as a comparable value; `"null"` when there is none (always, on native). */
const hintKey = (): string => JSON.stringify(currentSessionHint());

/**
 * Set when a refresh failed for good: the hint it failed under. While the hint is unchanged nothing
 * refreshes and `onAuthFailure` does not fire again, so the app signs out once. A sign-in clears it,
 * and so does a new hint (another tab signed in; this tab shares its cookies).
 */
let signedOutUnder: string | null = null;

const isSignedOut = (): boolean => {
  if (signedOutUnder === null) return false;
  if (signedOutUnder === hintKey()) return true;
  signedOutUnder = null;
  return false;
};

const requestRefresh = async (signal: AbortSignal): Promise<Response> => {
  const headers: Record<string, string> = {
    'content-type': 'application/json',
    ...platformHeaders(),
  };
  const body: { refreshToken?: string } = {};
  if (isNative()) {
    const refresh = await config.getRefreshToken?.();
    if (refresh) body.refreshToken = refresh;
  }

  return fetch(`${config.baseUrl}/v1/auth/refresh`, {
    method: 'POST',
    credentials: fetchCredentials(),
    headers,
    body: JSON.stringify(body),
    signal,
  });
};

const performRefresh = async (): Promise<boolean> => {
  const signal = requestSignal({ limitMs: PAST_SERVER_LIMIT_MS });
  let response = await requestRefresh(signal);
  let problem = response.ok ? null : await parseProblem(response);
  if (problem?.code === 'REFRESH_RACE') {
    // Another tab or process rotated the token first. Its new token is stored by now or shortly,
    // so refresh once more with that one instead of failing the caller's request.
    await new Promise((resolve) => setTimeout(resolve, REFRESH_RACE_RETRY_MS));
    response = await requestRefresh(signal);
    problem = response.ok ? null : await parseProblem(response);
  }
  if (!response.ok) {
    // Still racing: do NOT clear tokens or trigger onAuthFailure, the session is alive.
    if (problem?.code === 'REFRESH_RACE') return false;
    if (response.status === 401 || response.status === 403) {
      signedOutUnder = hintKey();
      await clearTokens();
      config.onAuthFailure?.();
      return false;
    }
    throw new ApiError(
      response.status,
      problem?.code ?? 'UNKNOWN',
      problem?.title ?? response.statusText,
      problem?.detail,
      problem?.requestId,
    );
  }
  lastRefreshAt = Date.now();
  // Web reads nothing from the body: the response's cookies are the new session.
  if (isNative()) await storeTokens((await response.json()) as T.AuthTokens);
  else scheduleProactiveRefresh();
  return true;
};

/**
 * Across tabs: one tab at a time refreshes under the `gymos-refresh` lock. A tab that waited
 * re-reads the hint and skips the call when another tab refreshed meanwhile.
 */
const refreshAcrossTabs = async (): Promise<boolean> => {
  // Deliberate fallback, not an error: without the Web Locks API (native, older browsers) the in-tab
  // single flight is the only guard, and a second tab's refresh ends in REFRESH_RACE, retried once.
  if (isNative() || typeof navigator === 'undefined' || !('locks' in navigator)) {
    return performRefresh();
  }
  const seen = hintKey();
  return navigator.locks.request(REFRESH_LOCK, () => {
    if (hintKey() === seen) return performRefresh();
    if (isSessionHintLive(currentSessionHint(), Date.now())) return true;
    // Another tab signed out (or its refresh failed) while this one waited: the hint is gone or says
    // `signed-out`. This tab ends with it instead of refreshing with no session and signing out again.
    signedOutUnder = hintKey();
    return false;
  });
};

let sessionChange: Promise<boolean> | null = null;

const refreshAfterSessionChange = async (): Promise<boolean> =>
  (await sessionChange) === true ? true : refreshAcrossTabs();

/**
 * The one refresh path (ADR-0029 Decision 1): every caller in the tab awaits the same refresh,
 * tabs take turns under a lock, and after a failed refresh nothing refreshes again until a new
 * sign-in. Never refreshes while the hint says `signed-out`. Resolves true when the session is fresh.
 */
export const ensureFreshSession = (): Promise<boolean> => {
  if (isSignedOut() || currentSessionHint()?.kind === 'signed-out') return Promise.resolve(false);
  inFlightRefresh ??= refreshAfterSessionChange().finally(() => {
    inFlightRefresh = null;
  });
  return waitWhile(inFlightRefresh, requestSignal({}));
};

/** The `accessExp` the proactive timer was last set for; a new one starts a new timer. */
let proactiveFor: number | null = null;
let proactiveTimer: ReturnType<typeof setTimeout> | undefined;

const runProactiveRefresh = (): void => {
  if (document.visibilityState !== 'visible') {
    // A hidden tab waits: it refreshes when shown, or the next request refreshes first.
    document.addEventListener('visibilitychange', runProactiveRefresh, { once: true });
    return;
  }
  const hint = currentSessionHint();
  // Another tab may have refreshed already: only a hint that is still due refreshes.
  const now = Date.now();
  if (
    hint?.kind !== 'session' ||
    hint.accessExp * 1000 - PROACTIVE_LEAD_MS > now ||
    inRefreshGap(now)
  ) {
    scheduleProactiveRefresh();
    return;
  }
  ensureFreshSession().catch((error: unknown) => {
    // Safe to drop here: the next request meets the expired token, refreshes and reports the error.
    console.warn('[gymos] proactive session refresh failed', error);
  });
};

/** Web: refresh about 60 s before the access token expires, while the tab is visible. */
const scheduleProactiveRefresh = (): void => {
  if (isNative() || typeof document === 'undefined') return;
  const hint = currentSessionHint();
  if (hint?.kind !== 'session' || !isSessionHintLive(hint, Date.now())) return;
  if (proactiveFor === hint.accessExp) return;
  proactiveFor = hint.accessExp;
  clearTimeout(proactiveTimer);
  const now = Date.now();
  proactiveTimer = setTimeout(
    runProactiveRefresh,
    Math.max(
      0,
      hint.accessExp * 1000 - PROACTIVE_LEAD_MS - now,
      lastRefreshAt + MIN_REFRESH_GAP_MS - now,
    ),
  );
};

/** Web: the hint says the access token has expired, so refresh before spending a request on a 401. */
const accessExpired = (): boolean => {
  if (isNative()) return false;
  const hint = currentSessionHint();
  const now = Date.now();
  return (
    hint?.kind === 'session' &&
    isSessionHintLive(hint, now) &&
    hint.accessExp * 1000 <= now &&
    !inRefreshGap(now)
  );
};

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

/** One authenticated call, refreshing at most once. The caller reads the status. */
const attempt = async (
  method: Method,
  path: string,
  body: unknown,
  options: RequestOptions,
): Promise<Response> => {
  const authed = options.skipAuth !== true;
  // A refresh before the call counts as its one refresh.
  const refreshedFirst = authed && options._retried !== true && accessExpired();
  if (refreshedFirst) await waitWhile(ensureFreshSession(), options.signal);

  const headers: Record<string, string> = {
    ...options.headers,
    ...platformHeaders(),
  };
  if (body !== undefined) headers['content-type'] = 'application/json';
  if (options.idempotencyKey !== undefined) headers['idempotency-key'] = options.idempotencyKey;

  if (authed) {
    const token = await bearerToken();
    if (token) headers.authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${config.baseUrl}${path}`, {
    method,
    credentials: fetchCredentials(),
    headers,
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    ...(options.signal !== undefined ? { signal: options.signal } : {}),
    ...(options.cache !== undefined ? { cache: options.cache } : {}),
  });
  scheduleProactiveRefresh();

  if (response.status === 401 && authed && options._retried !== true && !refreshedFirst) {
    const refreshed = await waitWhile(ensureFreshSession(), options.signal);
    if (refreshed) return attempt(method, path, body, { ...options, _retried: true });
  }
  return response;
};

const STILL_RUNNING_WAIT_SECONDS = 2;
const LONGEST_WAIT_SECONDS = 30;

const secondsStillRunning = async (response: Response): Promise<number | null> => {
  if (response.status !== 409) return null;
  const problem = await parseProblem(response.clone());
  if (problem?.code !== 'IDEMPOTENCY_IN_PROGRESS') return null;
  const told: unknown = problem.retryAfterSeconds;
  return typeof told === 'number' && told >= 1
    ? Math.min(told, LONGEST_WAIT_SECONDS)
    : STILL_RUNNING_WAIT_SECONDS;
};

const send = async (
  method: Method,
  path: string,
  body?: unknown,
  options: RequestOptions = {},
): Promise<Response> => {
  if (method !== 'GET' && options.idempotencyKey === undefined) unanswered = null;
  const signal = requestSignal(options);
  const session = sessionOf();
  for (;;) {
    const response = await attempt(method, path, body, { ...options, signal });
    const seconds = await secondsStillRunning(response);
    if (seconds === null) return response;
    await waitWhile(new Promise((resolve) => setTimeout(resolve, seconds * 1000)), signal);
    if (sessionOf() !== session)
      throw new Error(`${method} ${path} not sent again: the session changed`);
  }
};

const request = async <TResponse>(
  method: 'GET' | 'POST' | 'PUT' | 'PATCH',
  path: string,
  body?: unknown,
  options: RequestOptions = {},
): Promise<TResponse> => {
  const keyed =
    options.idempotent === true
      ? { ...options, idempotencyKey: saveKeyFor(saveOf(method, path, body)) }
      : options;
  const response = await send(method, path, body, keyed);
  if (!response.ok) {
    if (!mayStillBeSaved(response.status)) answered(keyed.idempotencyKey);
    await throwApiError(response);
  }
  const answer = (await response.json()) as TResponse;
  answered(keyed.idempotencyKey);
  return answer;
};

const requestBlob = async (path: string): Promise<Blob> => {
  const response = await send('GET', path);
  if (!response.ok) await throwApiError(response);
  return response.blob();
};

/** The hint's longest life (a session family's 30 days): `signed-out` stays until a sign-out reaches the API. */
const SIGNED_OUT_HINT_MAX_AGE_SEC = 30 * 24 * 3600;

/**
 * Web: marks this browser signed out when the sign-out could not reach the API (ADR-0029 Z5). Page
 * script cannot delete the HttpOnly session cookies, so it writes `gymos_hint=signed-out`: the proxy
 * serves /login, nothing refreshes, and the next load sends the logout (`retryPendingSignOut`).
 */
export const markSignedOut = (): void => {
  if (isNative() || typeof document === 'undefined') return;
  const secure =
    typeof location !== 'undefined' && location.protocol === 'https:' ? '; Secure' : '';
  document.cookie = `${SESSION_HINT_COOKIE}=signed-out; Path=/; Max-Age=${SIGNED_OUT_HINT_MAX_AGE_SEC}; SameSite=Lax${secure}`;
};

/** The logout this load is retrying, if any; a sign-in waits for it so its reply cannot clear the new cookies. */
let pendingSignOut: Promise<void> | null = null;

/**
 * Web, once per load: a `signed-out` hint means an earlier sign-out never reached the API. Sends it
 * now; the API revokes the session and clears every cookie, the hint included. A failure keeps the
 * hint, so the next load tries again.
 */
export const retryPendingSignOut = (): Promise<void> => {
  if (currentSessionHint()?.kind !== 'signed-out') return Promise.resolve();
  pendingSignOut ??= request<{ ok: boolean }>('POST', '/v1/auth/logout', {}, { skipAuth: true })
    .then(
      () => undefined,
      (error: unknown) => {
        // Recovered by design: the `signed-out` hint stays, and the next load sends the logout again.
        console.warn(
          '[gymos] the pending sign-out did not reach the server; retrying next load',
          error,
        );
      },
    )
    .finally(() => {
      pendingSignOut = null;
    });
  return pendingSignOut;
};

/** A new sign-in on this device: refreshing is allowed again and the session's tokens are kept. */
const signedIn = async (data: T.AuthTokens): Promise<T.AuthTokens> => {
  signedOutUnder = null;
  unanswered = null;
  await storeTokens(data);
  scheduleProactiveRefresh();
  return data;
};

const PASSWORD_CHANGE_LIMIT_MS = 20_000;

const waitWithin = <TResult>(signal: AbortSignal, work: Promise<TResult>): Promise<TResult> =>
  Promise.race([
    work,
    new Promise<never>((_resolve, reject) => {
      const stop = () => reject(new DOMException('No answer in time', 'TimeoutError'));
      if (signal.aborted) stop();
      else signal.addEventListener('abort', stop, { once: true });
    }),
  ]);

const requestPasswordChange = async (
  input: T.ChangePasswordInput,
  signal: AbortSignal,
): Promise<T.AuthTokens> => {
  const change = async (): Promise<T.AuthTokens> =>
    signedIn(
      await request<T.AuthTokens>('POST', '/v1/auth/password/change', input, {
        _retried: true,
        signal,
      }),
    );
  while (inFlightRefresh !== null || sessionChange !== null) {
    await waitWithin(signal, Promise.resolve(inFlightRefresh ?? sessionChange));
  }
  const running =
    isNative() || typeof navigator === 'undefined' || !('locks' in navigator)
      ? change()
      : navigator.locks.request(REFRESH_LOCK, { signal }, change);
  sessionChange = running.then(
    () => true,
    () => false,
  );
  try {
    return await running;
  } finally {
    sessionChange = null;
  }
};

const changePassword = async (input: T.ChangePasswordInput): Promise<T.AuthTokens> => {
  const signal = AbortSignal.timeout(PASSWORD_CHANGE_LIMIT_MS);
  const refreshedFirst = accessExpired();
  if (refreshedFirst) await waitWithin(signal, ensureFreshSession());
  try {
    return await requestPasswordChange(input, signal);
  } catch (error) {
    if (refreshedFirst || !(error instanceof ApiError) || error.status !== 401) throw error;
    if (!(await waitWithin(signal, ensureFreshSession()))) throw error;
    return requestPasswordChange(input, signal);
  }
};

export const api = {
  login: async (email: string, password: string, humanToken?: string): Promise<T.AuthTokens> => {
    await pendingSignOut;
    const data = await request<T.AuthTokens>(
      'POST',
      '/v1/auth/login',
      { email, password, humanToken },
      { skipAuth: true },
    );
    return signedIn(data);
  },
  signupCoachStart: (input: T.SignupCoachStartInput) =>
    request<{ ok: boolean }>('POST', '/v1/auth/signup/coach/start', input, { skipAuth: true }),
  signupCoachConfirm: async (email: string, code: string): Promise<T.AuthTokens> => {
    await pendingSignOut;
    const data = await request<T.AuthTokens>(
      'POST',
      '/v1/auth/signup/coach/confirm',
      { email, code },
      { skipAuth: true },
    );
    return signedIn(data);
  },
  signupCoachResend: (email: string) =>
    request<{ ok: boolean }>('POST', '/v1/auth/signup/coach/resend', { email }, { skipAuth: true }),
  forgotPassword: (email: string, humanToken?: string) =>
    request<{ ok: boolean }>(
      'POST',
      '/v1/auth/password/forgot',
      { email, humanToken },
      { skipAuth: true },
    ),
  resetPassword: (email: string, code: string, newPassword: string) =>
    request<{ ok: boolean }>(
      'POST',
      '/v1/auth/password/reset',
      { email, code, newPassword },
      { skipAuth: true },
    ),
  changePassword,
  logout: async (): Promise<void> => {
    const body: { refreshToken?: string } = {};
    if (isNative()) {
      const refresh = await config.getRefreshToken?.();
      if (refresh) body.refreshToken = refresh;
    }
    try {
      await request<{ ok: boolean }>('POST', '/v1/auth/logout', body, { skipAuth: true });
    } finally {
      await clearTokens();
    }
  },
  logoutAll: async (): Promise<void> => {
    try {
      await request<{ ok: boolean; revoked: number }>('POST', '/v1/auth/logout-all', {});
    } catch (e) {
      // Any other failure keeps the tokens: nothing is confirmed, and a retry needs them. A 401 means this
      // session is already gone, so there is nothing left to retry.
      if (e instanceof ApiError && e.status === 401) await clearTokens();
      throw e;
    }
    await clearTokens();
  },
  publicConfig: () =>
    request<T.PublicConfig>('GET', '/v1/config/public', undefined, { skipAuth: true }),
  freshPublicConfig: () =>
    request<T.PublicConfig>('GET', '/v1/config/public', undefined, {
      skipAuth: true,
      cache: 'reload',
    }),
  me: {
    get: () => request<T.Me>('GET', '/v1/me'),
    update: (input: T.UpdateMeInput) => request<T.Me>('PATCH', '/v1/me', input),
    mealInstructions: {
      get: () =>
        request<{ instructions: T.CoachMealInstructions | null }>(
          'GET',
          '/v1/me/meal-instructions',
        ),
      put: (text: string) =>
        request<{ instructions: T.SavedCoachMealInstructions }>('PUT', '/v1/me/meal-instructions', {
          text,
        }),
    },
  },

  clients: {
    list: (q?: string) =>
      request<{ items: T.ClientListItem[] }>(
        'GET',
        `/v1/clients${q ? `?q=${encodeURIComponent(q)}` : ''}`,
      ),
    roster: (query: T.RosterQuery = {}) => {
      const search = new URLSearchParams(
        Object.entries(query).map(([key, value]) => [key, String(value)]),
      ).toString();
      return request<T.RosterPage>('GET', `/v1/roster${search ? `?${search}` : ''}`);
    },
    create: (input: {
      name: string;
      sex: 'F' | 'M';
      dob?: string;
      phone?: string;
      email?: string;
      heightCm?: number;
      activityLevel?: number;
      medicalFlags?: {
        pregnant?: boolean;
        conditions?: string[];
        physicianClearanceRequired?: boolean;
      };
    }) => request<T.Client>('POST', '/v1/clients', input, { idempotent: true }),
    onboard: (input: T.OnboardClientInput, idempotencyKey: string = uuid(), signal?: AbortSignal) =>
      request<T.OnboardClientResult>('POST', '/v1/clients/onboard', input, {
        headers: { 'idempotency-key': idempotencyKey },
        signal,
      }),
    detail: (clientId: string, signal?: AbortSignal) =>
      request<T.ClientDetail>('GET', `/v1/clients/${clientId}`, undefined, { signal }),
    /** Check-ins, vitals and plan publishes on one time axis, with the goal (F7.4). */
    progress: (clientId: string) =>
      request<T.ProgressSeries>('GET', `/v1/clients/${clientId}/progress`),
    update: (clientId: string, input: Record<string, unknown>) =>
      request<T.Client>('PATCH', `/v1/clients/${clientId}`, input),
    /** Signs an unsigned intake after onboarding (F7.7); a signed one answers 409 ALREADY_SIGNED. */
    collectSignature: (clientId: string, input: T.SignedClientIntake) =>
      request<T.ClientSignature>('POST', `/v1/clients/${clientId}/signature`, input),
    credentialsPdf: (clientId: string): Promise<Blob> =>
      requestBlob(`/v1/clients/${clientId}/credentials.pdf`),
  },

  vitals: {
    list: (clientId: string) =>
      request<{ items: T.Vitals[] }>('GET', `/v1/clients/${clientId}/vitals`),
    record: (clientId: string, input: Record<string, number | string | undefined>) =>
      request<T.Vitals>('POST', `/v1/clients/${clientId}/vitals`, input, { idempotent: true }),
  },

  dietary: {
    get: (clientId: string) =>
      request<{ profile: T.DietaryProfile }>('GET', `/v1/clients/${clientId}/dietary-profile`),
    put: (clientId: string, restrictions: T.Restriction[], version?: number) =>
      request<{ profile: NonNullable<T.DietaryProfile>; planFlagged: boolean }>(
        'PUT',
        `/v1/clients/${clientId}/dietary-profile`,
        { restrictions, version },
      ),
    /** What `put` with the same restrictions would flag, without writing (F7.6). */
    preview: (clientId: string, restrictions: T.Restriction[]) =>
      request<T.DietaryPreview>('POST', `/v1/clients/${clientId}/dietary-profile/preview`, {
        restrictions,
      }),
  },

  goals: {
    list: (clientId: string) =>
      request<{ items: T.Goal[] }>('GET', `/v1/clients/${clientId}/goals`),
    saveActive: (clientId: string, input: T.SaveActiveGoalInput) =>
      request<T.Goal>('PUT', `/v1/clients/${clientId}/goal`, input),
    create: (
      clientId: string,
      input: {
        preset: T.Goal['preset'];
        rate: T.Goal['rate'];
        startWeightKg: number;
        targetWeightKg?: number;
        targetDate?: string;
        checkinWeekday?: number;
        bodyFatPct?: number;
        targetKcal?: number;
      },
    ) => request<T.Goal>('POST', `/v1/clients/${clientId}/goals`, input, { idempotent: true }),
    setStatus: (goalId: string, status: 'ACHIEVED' | 'ABANDONED') =>
      request<T.Goal>('PATCH', `/v1/goals/${goalId}`, { status }),
  },

  notes: {
    /** The newest 100, newest first (needs notes.read). */
    list: (clientId: string) =>
      request<{ items: T.CoachNote[] }>('GET', `/v1/clients/${clientId}/notes`),
    /** Needs notes.write; `body` is HTML, 1 to 4000 characters, cleaned by the API (422 NOTE_REFUSED when it cannot be). `writtenAt` is when it was written, if it is sent later. */
    create: (clientId: string, body: string, writtenAt?: string, idempotencyKey?: string) =>
      request<T.CoachNote>(
        'POST',
        `/v1/clients/${clientId}/notes`,
        { body, writtenAt },
        idempotencyKey === undefined ? {} : { idempotencyKey },
      ),
  },

  checkIns: {
    due: () => request<{ items: T.DueCheckIn[] }>('GET', '/v1/check-ins'),
    forClient: (clientId: string) =>
      request<{ items: T.CheckIn[] }>('GET', `/v1/clients/${clientId}/check-ins`),
    get: (checkInId: string) => request<T.CheckIn>('GET', `/v1/check-ins/${checkInId}`),
    // Optional here until S07; the server requires adherenceRating on both and vitals.weightKg on complete.
    complete: (
      clientId: string,
      input: {
        checkInId?: string;
        vitals?: Record<string, number | string | undefined>;
        adherenceRating?: 1 | 2 | 3 | 4 | 5;
        coachNotes?: string;
      },
    ) =>
      request<{ checkInId: string; verdict: T.Verdict; vitalsId: string | null }>(
        'POST',
        `/v1/clients/${clientId}/check-ins`,
        input,
        { idempotent: true },
      ),
    // A reading left out keeps its stored value; `null` clears it (S07 fix round 1).
    update: (
      checkInId: string,
      input: {
        vitals?: Record<string, number | string | null | undefined>;
        adherenceRating?: 1 | 2 | 3 | 4 | 5;
        coachNotes?: string | null;
      },
    ) =>
      request<{ checkInId: string; verdict: T.Verdict; vitalsId: string | null }>(
        'PATCH',
        `/v1/check-ins/${checkInId}`,
        input,
      ),
    apply: (checkInId: string, body?: { override: { reason: string } }) =>
      request<T.ApplyResult>('POST', `/v1/check-ins/${checkInId}/apply`, body, {
        idempotent: true,
        limitMs: PAST_SERVER_LIMIT_MS,
      }),
  },

  foods: {
    list: (q?: string, clientId?: string) => {
      const query = new URLSearchParams({
        ...(q ? { q } : {}),
        ...(clientId === undefined ? {} : { clientId }),
      }).toString();
      return request<{ items: T.Food[] }>('GET', `/v1/foods${query ? `?${query}` : ''}`);
    },
  },

  plans: {
    /** Every version, newest first (F7.5). */
    list: (clientId: string) =>
      request<{ items: T.PlanVersion[] }>('GET', `/v1/clients/${clientId}/meal-plans`),
    results: (clientId: string) =>
      request<{ items: T.PlanResult[] }>('GET', `/v1/clients/${clientId}/meal-plans/results`),
    get: (planId: string) => request<T.PlanWithItems>('GET', `/v1/meal-plans/${planId}`),
    /** Each day of the version against its targets (F7.5). */
    drift: (planId: string) => request<T.PlanDrift>('GET', `/v1/meal-plans/${planId}/drift`),
    /** The version against the client's live version (F7.5). */
    diff: (planId: string) => request<T.PlanDiff>('GET', `/v1/meal-plans/${planId}/diff`),
    generate: (
      clientId: string,
      body?: {
        override?: { reason: string };
        mealCount?: 3 | 4 | 5;
        title?: string;
        /** One per generate the coach asks for, kept on its retries: a succeeded one is replayed, never repeated. */
        idempotencyKey?: string;
      },
    ) =>
      request<T.PlanWithItems & { generationId: string }>(
        'POST',
        `/v1/clients/${clientId}/meal-plans/generate`,
        body ?? {},
        { idempotent: true, limitMs: PAST_SERVER_LIMIT_MS },
      ),
    patch: (planId: string, ops: T.PlanOp[], shown?: T.ShownPortion[], idempotencyKey?: string) =>
      request<T.PlanWithItems>(
        'PATCH',
        `/v1/meal-plans/${planId}`,
        { ops, shown },
        {
          ...(ops.some(({ op }) => op === 'add-option') ? { limitMs: PAST_SERVER_LIMIT_MS } : {}),
          ...(idempotencyKey === undefined ? {} : { idempotencyKey }),
        },
      ),
    check: (planId: string, ops: T.PlanOp[], shown: T.ShownPortion[]) =>
      request<T.PlanCheck>('POST', `/v1/meal-plans/${planId}/check`, { ops, shown }),
    publish: (planId: string, body: T.PublishPlanBody) =>
      request<T.PlanSummary>('POST', `/v1/meal-plans/${planId}/publish`, body, {
        idempotent: true,
      }),
    regenerateMeal: (
      planId: string,
      day: number,
      mealIndex: number,
      shown?: T.ShownFood[],
      override?: { reason: string },
    ) =>
      request<T.PlanWithItems>(
        'POST',
        `/v1/meal-plans/${planId}/days/${day}/meals/${mealIndex}/regenerate`,
        { shown, override },
        { idempotent: true, limitMs: PAST_SERVER_LIMIT_MS },
      ),
    replaceMeals: (
      planId: string,
      body: {
        generationId: string | null;
        shown?: T.ShownPortion[];
        override?: { reason: string };
      },
    ) =>
      request<T.PlanWithItems>('POST', `/v1/meal-plans/${planId}/regenerate`, body, {
        idempotent: true,
        limitMs: PAST_SERVER_LIMIT_MS,
      }),
    addSnack: (planId: string, body: T.AddSnackBody) =>
      request<T.SnackAdded>('POST', `/v1/meal-plans/${planId}/snacks`, body, {
        idempotent: true,
        limitMs: PAST_SERVER_LIMIT_MS,
      }),
    removeSnack: (planId: string, body: T.RemoveSnackBody) =>
      request<T.SnackRemoved>('POST', `/v1/meal-plans/${planId}/snacks/remove`, body, {
        idempotent: true,
      }),
    startNewDraft: (planId: string, body: { override?: { reason: string } }) =>
      request<T.NewDraft>('POST', `/v1/meal-plans/${planId}/draft`, body, { idempotent: true }),
    dietPlanPdf: (planId: string): Promise<Blob> =>
      requestBlob(`/v1/meal-plans/${planId}/diet-plan.pdf`),
    /** Only a draft; answers 204 with no body (F7.5). */
    discard: async (planId: string): Promise<void> => {
      const response = await send('DELETE', `/v1/meal-plans/${planId}`);
      if (!response.ok) await throwApiError(response);
    },
  },

  /** The signed-in coach's unfinished intakes (F7.9). */
  intakeDrafts: {
    list: (signal?: AbortSignal) =>
      request<{ items: T.IntakeDraftSummary[] }>('GET', '/v1/intake-drafts', undefined, { signal }),
    get: (draftId: string, signal?: AbortSignal) =>
      request<T.IntakeDraft>('GET', `/v1/intake-drafts/${draftId}`, undefined, { signal }),
    create: (input: T.IntakeDraftInput, idempotencyKey?: string, signal?: AbortSignal) =>
      request<T.IntakeDraft>('POST', '/v1/intake-drafts', input, {
        ...(idempotencyKey === undefined ? {} : { headers: { 'idempotency-key': idempotencyKey } }),
        signal,
      }),
    update: (draftId: string, input: T.IntakeDraftInput, signal?: AbortSignal) =>
      request<T.IntakeDraft>('PUT', `/v1/intake-drafts/${draftId}`, input, { signal }),
    /** Answers 204 with no body. */
    discard: async (draftId: string, signal?: AbortSignal): Promise<void> => {
      const response = await send('DELETE', `/v1/intake-drafts/${draftId}`, undefined, { signal });
      if (!response.ok) await throwApiError(response);
    },
  },

  /** Without `scope` the server picks its default (see `ClientScope`). */
  today: (scope?: T.ClientScope) =>
    request<T.Today>('GET', `/v1/today${scope === undefined ? '' : `?scope=${scope}`}`),

  /** The pulse, or `null` when the server answers 304 to `etag` (nothing changed). */
  pulse: async (etag?: string, scope?: T.ClientScope): Promise<T.Pulse | null> => {
    const response = await send(
      'GET',
      `/v1/pulse${scope === undefined ? '' : `?scope=${scope}`}`,
      undefined,
      etag === undefined ? {} : { headers: { 'if-none-match': etag } },
    );
    if (response.status === 304) return null;
    if (!response.ok) await throwApiError(response);
    return (await response.json()) as T.Pulse;
  },

  notifications: {
    list: () => request<{ items: T.Notification[] }>('GET', '/v1/notifications'),
    unreadCount: () => request<{ count: number }>('GET', '/v1/notifications/unread-count'),
    markRead: (id: string) => request<{ ok: boolean }>('POST', `/v1/notifications/${id}/read`),
    markAllRead: () => request<{ ok: boolean }>('POST', '/v1/notifications/read-all'),
  },
};

export type Api = typeof api;
