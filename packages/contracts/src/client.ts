import type * as T from './types';

/**
 * Typed API client — the ONLY http transport feature code may use
 * (raw fetch is lint-banned in packages/app).
 *
 * Web (default): relative URLs, same-origin cookies for refresh (`gymos_refresh`)
 * and access (`gymos_access`) JWTs; in-memory access token is still set after
 * login/refresh for Bearer when present. On reload the HttpOnly access cookie
 * authenticates without a prior refresh.
 * Mobile: call `configureApiClient` with an absolute `baseUrl` and secure-store
 * backed token getters/setters.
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
  ) {
    super(`${code}: ${title}`);
  }
}

/** The web session hint cookie (ADR-0029 Decision 1). Page script can read and write it. */
export const SESSION_HINT_COOKIE = 'gymos_hint';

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

const uuid = (): string =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;

type ClientConfig = {
  baseUrl: string;
  clientPlatform: 'web' | 'mobile';
  /** Return the current access token (Bearer), or null. */
  getAccessToken: () => string | null | Promise<string | null>;
  /** Persist a new access token (or clear with null). */
  setAccessToken: (token: string | null) => void | Promise<void>;
  /** Return the raw refresh token for native clients (web uses httpOnly cookie). */
  getRefreshToken?: () => string | null | Promise<string | null>;
  /** Persist refresh token on native (web ignores — cookie handles it). */
  setRefreshToken?: (token: string | null) => void | Promise<void>;
  /** Called after a hard auth failure (refresh also failed). */
  onAuthFailure?: () => void;
};

let memoryAccessToken: string | null = null;

let config: ClientConfig = {
  baseUrl: '',
  clientPlatform: 'web',
  getAccessToken: () => memoryAccessToken,
  setAccessToken: (token) => {
    memoryAccessToken = token;
  },
};

export const configureApiClient = (next: Partial<ClientConfig>): void => {
  config = { ...config, ...next };
};

export const getApiClientConfig = (): Readonly<ClientConfig> => config;

type RequestOptions = {
  idempotent?: boolean;
  skipAuth?: boolean;
  _retried?: boolean;
  headers?: Record<string, string>;
};

const parseProblem = async (response: Response): Promise<T.Problem | null> =>
  (await response.json().catch(() => null)) as T.Problem | null;

const throwApiError = async (response: Response): Promise<never> => {
  const problem = await parseProblem(response);
  throw new ApiError(
    response.status,
    problem?.code ?? 'UNKNOWN',
    problem?.title ?? response.statusText,
    problem?.detail,
    problem?.requestId,
    problem?.retryAfterSeconds,
  );
};

/**
 * In-flight refresh promise, shared by every caller that hits a 401 at the
 * same time. Without this, N concurrent requests each losing their access
 * token would fire N `/v1/auth/refresh` calls — wasting a refresh-token
 * rotation per extra call and racing the server's reuse detection. Only the
 * first caller performs the network call; everyone else awaits its result.
 */
let inFlightRefresh: Promise<boolean> | null = null;

/** How long a refresh that lost a race waits for the winner's new token to be stored. */
const REFRESH_RACE_RETRY_MS = 250;

const requestRefresh = async (): Promise<Response> => {
  const headers: Record<string, string> = {
    'content-type': 'application/json',
    'x-client-version': config.clientPlatform === 'mobile' ? 'pilot-mobile' : 'pilot-web',
    'x-client-platform': config.clientPlatform,
  };
  const body: { refreshToken?: string } = {};
  if (config.getRefreshToken) {
    const refresh = await config.getRefreshToken();
    if (refresh) body.refreshToken = refresh;
  }

  return fetch(`${config.baseUrl}/v1/auth/refresh`, {
    method: 'POST',
    credentials: 'same-origin',
    headers,
    body: JSON.stringify(body),
  });
};

const performRefresh = async (): Promise<boolean> => {
  let response = await requestRefresh();
  let problem = response.ok ? null : await parseProblem(response);
  if (problem?.code === 'REFRESH_RACE') {
    // Another tab or process rotated the token first. Its new token is stored by now or shortly,
    // so refresh once more with that one instead of failing the caller's request.
    await new Promise((resolve) => setTimeout(resolve, REFRESH_RACE_RETRY_MS));
    response = await requestRefresh();
    problem = response.ok ? null : await parseProblem(response);
  }
  if (!response.ok) {
    // Still racing: do NOT clear tokens or trigger onAuthFailure, the session is alive.
    if (problem?.code === 'REFRESH_RACE') return false;
    if (response.status === 401 || response.status === 403) {
      await config.setAccessToken(null);
      await config.setRefreshToken?.(null);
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
  const data = (await response.json()) as T.AuthTokens;
  await config.setAccessToken(data.accessToken);
  if (data.refreshToken) await config.setRefreshToken?.(data.refreshToken);
  return true;
};

const refreshAccessToken = (): Promise<boolean> => {
  inFlightRefresh ??= performRefresh().finally(() => {
    inFlightRefresh = null;
  });
  return inFlightRefresh;
};

/** One authenticated call, refreshing once on a 401. The caller reads the status. */
const send = async (
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE',
  path: string,
  body?: unknown,
  options: RequestOptions = {},
): Promise<Response> => {
  const headers: Record<string, string> = {
    ...options.headers,
    'x-client-version': config.clientPlatform === 'mobile' ? 'pilot-mobile' : 'pilot-web',
    'x-client-platform': config.clientPlatform,
  };
  if (body !== undefined) headers['content-type'] = 'application/json';
  if (options.idempotent === true) headers['idempotency-key'] = uuid();

  if (options.skipAuth !== true) {
    const token = await config.getAccessToken();
    if (token) headers.authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${config.baseUrl}${path}`, {
    method,
    credentials: 'same-origin',
    headers,
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });

  if (response.status === 401 && options.skipAuth !== true && options._retried !== true) {
    const refreshed = await refreshAccessToken();
    if (refreshed) return send(method, path, body, { ...options, _retried: true });
  }
  return response;
};

const request = async <TResponse>(
  method: 'GET' | 'POST' | 'PUT' | 'PATCH',
  path: string,
  body?: unknown,
  options: RequestOptions = {},
): Promise<TResponse> => {
  const response = await send(method, path, body, options);
  if (!response.ok) await throwApiError(response);
  return (await response.json()) as TResponse;
};

const requestBlob = async (path: string): Promise<Blob> => {
  const headers: Record<string, string> = {
    'x-client-version': config.clientPlatform === 'mobile' ? 'pilot-mobile' : 'pilot-web',
    'x-client-platform': config.clientPlatform,
  };
  const token = await config.getAccessToken();
  if (token) headers.authorization = `Bearer ${token}`;

  let response = await fetch(`${config.baseUrl}${path}`, {
    method: 'GET',
    credentials: 'same-origin',
    headers,
  });

  if (response.status === 401) {
    const refreshed = await refreshAccessToken();
    if (refreshed) {
      const retryHeaders = { ...headers };
      const next = await config.getAccessToken();
      if (next) retryHeaders.authorization = `Bearer ${next}`;
      else delete retryHeaders.authorization;
      response = await fetch(`${config.baseUrl}${path}`, {
        method: 'GET',
        credentials: 'same-origin',
        headers: retryHeaders,
      });
    }
  }

  if (!response.ok) await throwApiError(response);
  return response.blob();
};

export const api = {
  login: async (email: string, password: string): Promise<T.AuthTokens> => {
    const data = await request<T.AuthTokens>(
      'POST',
      '/v1/auth/login',
      { email, password },
      { skipAuth: true },
    );
    await config.setAccessToken(data.accessToken);
    if (data.refreshToken) await config.setRefreshToken?.(data.refreshToken);
    return data;
  },
  signupCoachStart: (input: T.SignupCoachStartInput) =>
    request<{ ok: boolean }>('POST', '/v1/auth/signup/coach/start', input, { skipAuth: true }),
  signupCoachConfirm: async (email: string, code: string): Promise<T.AuthTokens> => {
    const data = await request<T.AuthTokens>(
      'POST',
      '/v1/auth/signup/coach/confirm',
      { email, code },
      { skipAuth: true },
    );
    await config.setAccessToken(data.accessToken);
    if (data.refreshToken) await config.setRefreshToken?.(data.refreshToken);
    return data;
  },
  signupCoachResend: (email: string) =>
    request<{ ok: boolean }>('POST', '/v1/auth/signup/coach/resend', { email }, { skipAuth: true }),
  forgotPassword: (email: string) =>
    request<{ ok: boolean }>('POST', '/v1/auth/password/forgot', { email }, { skipAuth: true }),
  resetPassword: (email: string, code: string, newPassword: string) =>
    request<{ ok: boolean }>(
      'POST',
      '/v1/auth/password/reset',
      { email, code, newPassword },
      { skipAuth: true },
    ),
  logout: async (): Promise<void> => {
    const body: { refreshToken?: string } = {};
    if (config.getRefreshToken) {
      const refresh = await config.getRefreshToken();
      if (refresh) body.refreshToken = refresh;
    }
    try {
      await request<{ ok: boolean }>('POST', '/v1/auth/logout', body, { skipAuth: true });
    } finally {
      await config.setAccessToken(null);
      await config.setRefreshToken?.(null);
    }
  },
  logoutAll: async (): Promise<void> => {
    try {
      await request<{ ok: boolean; revoked: number }>('POST', '/v1/auth/logout-all', {});
    } catch (e) {
      // Any other failure keeps the tokens: nothing is confirmed, and a retry needs them. A 401 means this
      // session is already gone, so there is nothing left to retry.
      if (e instanceof ApiError && e.status === 401) {
        await config.setAccessToken(null);
        await config.setRefreshToken?.(null);
      }
      throw e;
    }
    await config.setAccessToken(null);
    await config.setRefreshToken?.(null);
  },
  publicConfig: () =>
    request<T.PublicConfig>('GET', '/v1/config/public', undefined, { skipAuth: true }),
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
    onboard: (input: T.OnboardClientInput) =>
      request<T.OnboardClientResult>('POST', '/v1/clients/onboard', input, { idempotent: true }),
    detail: (clientId: string) => request<T.ClientDetail>('GET', `/v1/clients/${clientId}`),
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
    put: (clientId: string, restrictions: T.Restriction[]) =>
      request<{ profile: NonNullable<T.DietaryProfile>; planFlagged: boolean }>(
        'PUT',
        `/v1/clients/${clientId}/dietary-profile`,
        { restrictions },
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
      request<T.Goal>('PUT', `/v1/clients/${clientId}/goal`, input, { idempotent: true }),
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
    /** Needs notes.write; `body` is HTML, 1 to 4000 characters, cleaned by the API (422 NOTE_REFUSED when it cannot be). */
    create: (clientId: string, body: string) =>
      request<T.CoachNote>('POST', `/v1/clients/${clientId}/notes`, { body }),
  },

  checkIns: {
    due: () => request<{ items: T.DueCheckIn[] }>('GET', '/v1/check-ins'),
    forClient: (clientId: string) =>
      request<{ items: T.CheckIn[] }>('GET', `/v1/clients/${clientId}/check-ins`),
    get: (checkInId: string) => request<T.CheckIn>('GET', `/v1/check-ins/${checkInId}`),
    // Optional here until S07; the server requires vitals.weightKg and adherenceRating (O9) on both.
    complete: (
      clientId: string,
      input: {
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
    apply: (checkInId: string) =>
      request<T.ApplyResult>('POST', `/v1/check-ins/${checkInId}/apply`, undefined, {
        idempotent: true,
      }),
  },

  foods: {
    list: (q?: string) =>
      request<{ items: T.Food[] }>('GET', `/v1/foods${q ? `?q=${encodeURIComponent(q)}` : ''}`),
  },

  plans: {
    /** Every version, newest first (F7.5). */
    list: (clientId: string) =>
      request<{ items: T.PlanVersion[] }>('GET', `/v1/clients/${clientId}/meal-plans`),
    get: (planId: string) => request<T.PlanWithItems>('GET', `/v1/meal-plans/${planId}`),
    /** Each day of the version against its targets (F7.5). */
    drift: (planId: string) => request<T.PlanDrift>('GET', `/v1/meal-plans/${planId}/drift`),
    /** The version against the client's live version (F7.5). */
    diff: (planId: string) => request<T.PlanDiff>('GET', `/v1/meal-plans/${planId}/diff`),
    generate: (
      clientId: string,
      body?: { override?: { reason: string }; mealCount?: 3 | 4 | 5; title?: string },
    ) =>
      request<T.PlanWithItems & { generationId: string }>(
        'POST',
        `/v1/clients/${clientId}/meal-plans/generate`,
        body ?? {},
        { idempotent: true },
      ),
    patch: (planId: string, ops: T.PlanOp[]) =>
      request<T.PlanWithItems>('PATCH', `/v1/meal-plans/${planId}`, { ops }),
    publish: (planId: string, body: T.PublishPlanBody) =>
      request<T.PlanSummary>('POST', `/v1/meal-plans/${planId}/publish`, body, {
        idempotent: true,
      }),
    regenerateMeal: (planId: string, day: number, mealIndex: number) =>
      request<T.PlanWithItems>(
        'POST',
        `/v1/meal-plans/${planId}/days/${day}/meals/${mealIndex}/regenerate`,
        {},
        { idempotent: true },
      ),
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
    list: () => request<{ items: T.IntakeDraftSummary[] }>('GET', '/v1/intake-drafts'),
    get: (draftId: string) => request<T.IntakeDraft>('GET', `/v1/intake-drafts/${draftId}`),
    create: (input: T.IntakeDraftInput) =>
      request<T.IntakeDraft>('POST', '/v1/intake-drafts', input),
    update: (draftId: string, input: T.IntakeDraftInput) =>
      request<T.IntakeDraft>('PUT', `/v1/intake-drafts/${draftId}`, input),
    /** Answers 204 with no body. */
    discard: async (draftId: string): Promise<void> => {
      const response = await send('DELETE', `/v1/intake-drafts/${draftId}`);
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
