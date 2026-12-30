import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type * as Client from './client';

// The client keeps module state (the in-flight refresh, the signed-out flag, the proactive timer):
// each test gets a fresh copy, as a new page load would.
let api: typeof Client.api;
let ApiError: typeof Client.ApiError;
let configureApiClient: typeof Client.configureApiClient;
let isTimeout: typeof Client.isTimeout;
let isUnanswered: typeof Client.isUnanswered;
let ensureFreshSession: typeof Client.ensureFreshSession;
let requestSignal: typeof Client.requestSignal;

beforeEach(async () => {
  vi.resetModules();
  ({
    api,
    ApiError,
    configureApiClient,
    ensureFreshSession,
    isTimeout,
    isUnanswered,
    requestSignal,
  } = await import('./client'));
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

const jsonResponse = (body: unknown, status: number): Response =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });

describe('contracts client — native refresh with token hooks', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('coalesces concurrent 401s into a single /v1/auth/refresh call', async () => {
    let accessToken: string | null = 'stale-token';
    let refreshCalls = 0;

    configureApiClient({
      baseUrl: '',
      clientPlatform: 'mobile',
      getAccessToken: () => accessToken,
      setAccessToken: (token) => {
        accessToken = token;
      },
    });

    globalThis.fetch = vi.fn(async (url: string | URL, init?: RequestInit) => {
      const path = String(url);
      if (path.endsWith('/v1/auth/refresh')) {
        refreshCalls += 1;
        // Real network latency — lets both callers pile up on the same promise.
        await new Promise((resolve) => setTimeout(resolve, 5));
        return jsonResponse({ accessToken: 'fresh-token', expiresIn: 900 }, 200);
      }
      const headers = init?.headers as Record<string, string> | undefined;
      if (headers?.authorization === 'Bearer fresh-token') {
        return jsonResponse({ count: 3 }, 200);
      }
      return jsonResponse({ code: 'AUTH_REQUIRED', title: 'Missing or expired token' }, 401);
    }) as unknown as typeof fetch;

    const [a, b] = await Promise.all([
      api.notifications.unreadCount(),
      api.notifications.unreadCount(),
    ]);

    expect(refreshCalls).toBe(1);
    expect(a).toEqual({ count: 3 });
    expect(b).toEqual({ count: 3 });
    expect(accessToken).toBe('fresh-token');
  });

  it('does not clear tokens or fire onAuthFailure when refresh loses a benign race', async () => {
    let accessToken: string | null = 'stale-token';
    const onAuthFailure = vi.fn();

    configureApiClient({
      baseUrl: '',
      clientPlatform: 'mobile',
      getAccessToken: () => accessToken,
      setAccessToken: (token) => {
        accessToken = token;
      },
      onAuthFailure,
    });

    globalThis.fetch = vi.fn((url: string | URL) => {
      const path = String(url);
      if (path.endsWith('/v1/auth/refresh')) {
        return Promise.resolve(
          jsonResponse({ code: 'REFRESH_RACE', title: 'Token already rotated. Retry' }, 401),
        );
      }
      return Promise.resolve(
        jsonResponse({ code: 'AUTH_REQUIRED', title: 'Missing or expired token' }, 401),
      );
    }) as unknown as typeof fetch;

    await expect(api.notifications.unreadCount()).rejects.toBeInstanceOf(ApiError);

    expect(accessToken).toBe('stale-token');
    expect(onAuthFailure).not.toHaveBeenCalled();
  });

  it('refreshes once more after losing a race, then retries the call with the new token', async () => {
    let accessToken: string | null = 'stale-token';
    let refreshCalls = 0;
    const onAuthFailure = vi.fn();

    configureApiClient({
      baseUrl: '',
      clientPlatform: 'mobile',
      getAccessToken: () => accessToken,
      setAccessToken: (token) => {
        accessToken = token;
      },
      onAuthFailure,
    });

    globalThis.fetch = vi.fn((url: string | URL, init?: RequestInit) => {
      const path = String(url);
      if (path.endsWith('/v1/auth/refresh')) {
        refreshCalls += 1;
        return Promise.resolve(
          refreshCalls === 1
            ? jsonResponse({ code: 'REFRESH_RACE', title: 'Token already rotated. Retry' }, 401)
            : jsonResponse({ accessToken: 'fresh-token', expiresIn: 900 }, 200),
        );
      }
      const headers = init?.headers as Record<string, string> | undefined;
      // Only the new token is accepted, so a retry with the stale one would fail this test.
      return Promise.resolve(
        headers?.authorization === 'Bearer fresh-token'
          ? jsonResponse({ count: 3 }, 200)
          : jsonResponse({ code: 'AUTH_REQUIRED', title: 'Missing or expired token' }, 401),
      );
    }) as unknown as typeof fetch;

    await expect(api.notifications.unreadCount()).resolves.toEqual({ count: 3 });

    expect(refreshCalls).toBe(2);
    expect(accessToken).toBe('fresh-token');
    expect(onAuthFailure).not.toHaveBeenCalled();
  });

  it('clears tokens and fires onAuthFailure when refresh actually fails', async () => {
    let accessToken: string | null = 'stale-token';
    const onAuthFailure = vi.fn();

    configureApiClient({
      baseUrl: '',
      clientPlatform: 'mobile',
      getAccessToken: () => accessToken,
      setAccessToken: (token) => {
        accessToken = token;
      },
      onAuthFailure,
    });

    globalThis.fetch = vi.fn((url: string | URL) => {
      const path = String(url);
      if (path.endsWith('/v1/auth/refresh')) {
        return Promise.resolve(
          jsonResponse({ code: 'AUTH_REQUIRED', title: 'Session expired' }, 401),
        );
      }
      return Promise.resolve(
        jsonResponse({ code: 'AUTH_REQUIRED', title: 'Missing or expired token' }, 401),
      );
    }) as unknown as typeof fetch;

    await expect(api.notifications.unreadCount()).rejects.toBeInstanceOf(ApiError);

    expect(accessToken).toBeNull();
    expect(onAuthFailure).toHaveBeenCalledTimes(1);
  });

  it('does not clear tokens on a transient refresh failure', async () => {
    let accessToken: string | null = 'stale-token';
    const onAuthFailure = vi.fn();

    configureApiClient({
      baseUrl: '',
      clientPlatform: 'mobile',
      getAccessToken: () => accessToken,
      setAccessToken: (token) => {
        accessToken = token;
      },
      onAuthFailure,
    });

    globalThis.fetch = vi.fn((url: string | URL) => {
      const path = String(url);
      if (path.endsWith('/v1/auth/refresh')) {
        return Promise.resolve(jsonResponse({ code: 'UPSTREAM', title: 'Try again' }, 503));
      }
      return Promise.resolve(
        jsonResponse({ code: 'AUTH_REQUIRED', title: 'Missing or expired token' }, 401),
      );
    }) as unknown as typeof fetch;

    await expect(api.notifications.unreadCount()).rejects.toMatchObject({ status: 503 });
    expect(accessToken).toBe('stale-token');
    expect(onAuthFailure).not.toHaveBeenCalled();
  });
});

const requestBody = (init?: RequestInit): unknown => {
  if (typeof init?.body !== 'string') {
    throw new Error('expected JSON string body');
  }
  return JSON.parse(init.body);
};

describe('contracts client — logout', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('includes refreshToken in the body when getRefreshToken returns a value', async () => {
    let accessToken: string | null = 'access';
    let refreshToken: string | null = 'refresh-abc';

    configureApiClient({
      baseUrl: '',
      clientPlatform: 'mobile',
      getAccessToken: () => accessToken,
      setAccessToken: (token) => {
        accessToken = token;
      },
      getRefreshToken: () => refreshToken,
      setRefreshToken: (token) => {
        refreshToken = token;
      },
    });

    globalThis.fetch = vi.fn((url: string | URL, init?: RequestInit) => {
      expect(String(url)).toMatch(/\/v1\/auth\/logout$/);
      expect(requestBody(init)).toEqual({ refreshToken: 'refresh-abc' });
      return Promise.resolve(jsonResponse({ ok: true }, 200));
    }) as unknown as typeof fetch;

    await api.logout();

    expect(globalThis.fetch).toHaveBeenCalledTimes(1);
    expect(accessToken).toBeNull();
    expect(refreshToken).toBeNull();
  });

  it('sends no refreshToken on web (the HttpOnly cookie carries it) and never calls the token hooks', async () => {
    const getRefreshToken = vi.fn(() => 'refresh-abc');
    const setAccessToken = vi.fn();

    configureApiClient({ baseUrl: '', clientPlatform: 'web', getRefreshToken, setAccessToken });

    globalThis.fetch = vi.fn((url: string | URL, init?: RequestInit) => {
      expect(String(url)).toMatch(/\/v1\/auth\/logout$/);
      expect(requestBody(init)).toEqual({});
      return Promise.resolve(jsonResponse({ ok: true }, 200));
    }) as unknown as typeof fetch;

    await api.logout();

    expect(getRefreshToken).not.toHaveBeenCalled();
    expect(setAccessToken).not.toHaveBeenCalled();
  });

  it('logout still clears local tokens when the request fails (this device always signs out)', async () => {
    let accessToken: string | null = 'access';
    let refreshToken: string | null = 'refresh-abc';

    configureApiClient({
      baseUrl: '',
      clientPlatform: 'mobile',
      getAccessToken: () => accessToken,
      setAccessToken: (token) => {
        accessToken = token;
      },
      getRefreshToken: () => refreshToken,
      setRefreshToken: (token) => {
        refreshToken = token;
      },
    });

    globalThis.fetch = vi.fn((url: string | URL) => {
      expect(String(url)).toMatch(/\/v1\/auth\/logout$/);
      return Promise.resolve(jsonResponse({ code: 'UPSTREAM', title: 'Try again' }, 503));
    }) as unknown as typeof fetch;

    await expect(api.logout()).rejects.toMatchObject({ status: 503 });
    expect(accessToken).toBeNull();
    expect(refreshToken).toBeNull();
  });

  describe('logoutAll tokens', () => {
    const setup = () => {
      const tokens = { access: 'access' as string | null, refresh: 'refresh-abc' as string | null };
      configureApiClient({
        baseUrl: '',
        clientPlatform: 'mobile',
        getAccessToken: () => tokens.access,
        setAccessToken: (token) => {
          tokens.access = token;
        },
        getRefreshToken: () => tokens.refresh,
        setRefreshToken: (token) => {
          tokens.refresh = token;
        },
      });
      return tokens;
    };
    const answer = (status: number) =>
      (globalThis.fetch = vi.fn(() =>
        Promise.resolve(jsonResponse({ code: 'X', title: 'x', ok: true, revoked: 1 }, status)),
      ) as unknown as typeof fetch);

    it.each([500, 503])('keeps both tokens on a %i so a retry can authenticate', async (status) => {
      const tokens = setup();
      answer(status);
      await expect(api.logoutAll()).rejects.toMatchObject({ status });
      expect(tokens).toEqual({ access: 'access', refresh: 'refresh-abc' });
    });

    it('keeps both tokens on a network error', async () => {
      const tokens = setup();
      globalThis.fetch = vi.fn(() => Promise.reject(new TypeError('offline')));
      await expect(api.logoutAll()).rejects.toBeInstanceOf(TypeError);
      expect(tokens).toEqual({ access: 'access', refresh: 'refresh-abc' });
    });

    it('clears both tokens on a 2xx', async () => {
      const tokens = setup();
      answer(200);
      await api.logoutAll();
      expect(tokens).toEqual({ access: null, refresh: null });
    });

    it('clears both tokens on a 401, where the session is already gone', async () => {
      const tokens = setup();
      answer(401);
      await expect(api.logoutAll()).rejects.toMatchObject({ status: 401 });
      expect(tokens).toEqual({ access: null, refresh: null });
    });
  });

  it('posts logout-all with the access token and then clears local tokens', async () => {
    let accessToken: string | null = 'access';
    let refreshToken: string | null = 'refresh-abc';

    configureApiClient({
      baseUrl: '',
      clientPlatform: 'mobile',
      getAccessToken: () => accessToken,
      setAccessToken: (token) => {
        accessToken = token;
      },
      getRefreshToken: () => refreshToken,
      setRefreshToken: (token) => {
        refreshToken = token;
      },
    });

    globalThis.fetch = vi.fn((url: string | URL, init?: RequestInit) => {
      expect(String(url)).toMatch(/\/v1\/auth\/logout-all$/);
      const headers = init?.headers as Record<string, string> | undefined;
      expect(headers?.authorization).toBe('Bearer access');
      return Promise.resolve(jsonResponse({ ok: true, revoked: 2 }, 200));
    }) as unknown as typeof fetch;

    await api.logoutAll();

    expect(accessToken).toBeNull();
    expect(refreshToken).toBeNull();
  });
});

describe('contracts client — problem request reference', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    configureApiClient({
      baseUrl: '',
      clientPlatform: 'web',
      getAccessToken: () => null,
      setAccessToken: () => undefined,
    });
  });

  const problem = (extra: Record<string, unknown>) => ({
    type: 'https://gymos.app/problems/internal',
    title: 'Something went wrong on our side',
    status: 500,
    code: 'INTERNAL',
    ...extra,
  });

  it('exposes the problem body requestId on ApiError', async () => {
    globalThis.fetch = vi.fn(() =>
      Promise.resolve(jsonResponse(problem({ requestId: 'req-7f3a' }), 500)),
    );

    await expect(api.login('coach@pilot.local', 'any-password')).rejects.toMatchObject({
      status: 500,
      code: 'INTERNAL',
      requestId: 'req-7f3a',
    });
  });

  it('exposes the problem body retryAfterSeconds on ApiError', async () => {
    globalThis.fetch = vi.fn(() =>
      Promise.resolve(
        jsonResponse(problem({ status: 429, code: 'ACCOUNT_LOCKED', retryAfterSeconds: 90 }), 429),
      ),
    );

    await expect(api.login('coach@pilot.local', 'any-password')).rejects.toMatchObject({
      status: 429,
      code: 'ACCOUNT_LOCKED',
      retryAfterSeconds: 90,
    });
  });

  it('leaves requestId undefined when the body has none (e.g. a proxy error page)', async () => {
    globalThis.fetch = vi.fn(() =>
      Promise.resolve(new Response('Internal Server Error', { status: 500 })),
    );

    const error: unknown = await api
      .login('coach@pilot.local', 'any-password')
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error instanceof ApiError && error.requestId).toBeUndefined();
  });

  it('exposes requestId when the refresh call itself fails with a problem', async () => {
    globalThis.fetch = vi.fn((url: string | URL) =>
      Promise.resolve(
        String(url).endsWith('/v1/auth/refresh')
          ? jsonResponse(problem({ status: 503, code: 'UPSTREAM', requestId: 'req-refresh' }), 503)
          : jsonResponse({ code: 'AUTH_REQUIRED', title: 'Missing or expired token' }, 401),
      ),
    ) as unknown as typeof fetch;

    await expect(api.notifications.unreadCount()).rejects.toMatchObject({
      status: 503,
      requestId: 'req-refresh',
    });
  });
});

describe('contracts client — pulse', () => {
  const pulse = {
    scope: 'mine',
    unreadCount: 2,
    counts: { redFlags: 0, plansBlocked: 0, overdue: 3, dueToday: 1, drafts: 0, intakeDrafts: 0 },
    etag: '"abc"',
  };
  const sentHeaders: Record<string, string>[] = [];

  beforeEach(() => {
    vi.restoreAllMocks();
    sentHeaders.length = 0;
    configureApiClient({
      baseUrl: '',
      clientPlatform: 'web',
      getAccessToken: () => 'token',
      setAccessToken: () => undefined,
    });
  });

  const serve = (response: () => Response) => {
    globalThis.fetch = vi.fn((_url: string | URL, init?: RequestInit) => {
      sentHeaders.push(init?.headers as Record<string, string>);
      return Promise.resolve(response());
    }) as unknown as typeof fetch;
  };

  it('returns the pulse and sends no If-None-Match on the first call', async () => {
    serve(() => jsonResponse(pulse, 200));
    await expect(api.pulse()).resolves.toEqual(pulse);
    expect(sentHeaders[0]?.['if-none-match']).toBeUndefined();
  });

  it('sends the ETag back and reads a 304 as "not modified"', async () => {
    serve(() => new Response(null, { status: 304 }));
    await expect(api.pulse('"abc"')).resolves.toBeNull();
    expect(sentHeaders[0]?.['if-none-match']).toBe('"abc"');
    // Web ignores the token hook: the cookie authenticates.
    expect(sentHeaders[0]?.authorization).toBeUndefined();
  });

  it('asks for a scope only when given one', async () => {
    const urls: string[] = [];
    globalThis.fetch = vi.fn((url: string | URL) => {
      urls.push(String(url));
      return Promise.resolve(jsonResponse(pulse, 200));
    }) as unknown as typeof fetch;
    await api.pulse('"abc"', 'all');
    await api.pulse();
    await api.today('mine');
    await api.today();
    expect(urls).toEqual(['/v1/pulse?scope=all', '/v1/pulse', '/v1/today?scope=mine', '/v1/today']);
  });

  it('throws an ApiError on a failure instead of reporting "not modified"', async () => {
    serve(() => jsonResponse({ title: 'Upstream down', status: 503, code: 'UPSTREAM' }, 503));
    await expect(api.pulse('"abc"')).rejects.toMatchObject({ status: 503, code: 'UPSTREAM' });
  });
});

describe('contracts client — body-token transport header (ADR-0029 Z1)', () => {
  const HEADER = 'x-token-transport';
  const me = { userId: 'u1', name: 'Coach' };

  const captureHeaders = (body: unknown): Record<string, string>[] => {
    const seen: Record<string, string>[] = [];
    globalThis.fetch = vi.fn((_url: string | URL, init?: RequestInit) => {
      seen.push({ ...(init?.headers as Record<string, string>) });
      return Promise.resolve(jsonResponse(body, 200));
    }) as unknown as typeof fetch;
    return seen;
  };

  it('native asks for body tokens on sign-in and sign-up confirm, and stores both', async () => {
    const stored: (string | null)[] = [];
    configureApiClient({
      baseUrl: '',
      clientPlatform: 'mobile',
      getAccessToken: () => null,
      setAccessToken: (token) => {
        stored.push(token);
      },
      getRefreshToken: () => 'refresh-abc',
      setRefreshToken: (token) => {
        stored.push(token);
      },
    });
    const seen = captureHeaders({ accessToken: 'a1', refreshToken: 'r1', expiresIn: 900, me });

    await api.login('coach@example.com', 'pw');
    await api.signupCoachConfirm('coach@example.com', '123456');

    expect(seen.map((h) => h[HEADER])).toEqual(['body', 'body']);
    expect(stored).toEqual(['a1', 'r1', 'a1', 'r1']);
  });

  it('native asks for body tokens on refresh', async () => {
    let access: string | null = 'stale';
    configureApiClient({
      baseUrl: '',
      clientPlatform: 'mobile',
      getAccessToken: () => access,
      setAccessToken: (token) => {
        access = token;
      },
      getRefreshToken: () => 'refresh-abc',
      setRefreshToken: () => undefined,
    });
    let refreshHeader: string | undefined;
    globalThis.fetch = vi.fn((url: string | URL, init?: RequestInit) => {
      const headers = init?.headers as Record<string, string>;
      if (String(url).endsWith('/v1/auth/refresh')) {
        refreshHeader = headers[HEADER];
        return Promise.resolve(
          jsonResponse({ accessToken: 'fresh', refreshToken: 'r2', expiresIn: 900, me }, 200),
        );
      }
      return Promise.resolve(
        headers.authorization === 'Bearer fresh'
          ? jsonResponse({ count: 1 }, 200)
          : jsonResponse({ code: 'AUTH_REQUIRED', title: 'Missing or expired token' }, 401),
      );
    }) as unknown as typeof fetch;

    await expect(api.notifications.unreadCount()).resolves.toEqual({ count: 1 });
    expect(refreshHeader).toBe('body');
    expect(access).toBe('fresh');
  });

  it('native omits cookies on every fetch; web keeps same-origin', async () => {
    const credentialsSeen = (): (RequestCredentials | undefined)[] => {
      const seen: (RequestCredentials | undefined)[] = [];
      globalThis.fetch = vi.fn((url: string | URL, init?: RequestInit) => {
        seen.push(init?.credentials);
        const headers = init?.headers as Record<string, string>;
        if (String(url).endsWith('/v1/auth/refresh')) {
          return Promise.resolve(
            jsonResponse({ accessToken: 'fresh', refreshToken: 'r2', expiresIn: 900, me }, 200),
          );
        }
        return Promise.resolve(
          headers.authorization === 'Bearer fresh'
            ? jsonResponse({ count: 1 }, 200)
            : jsonResponse({ code: 'AUTH_REQUIRED', title: 'Missing or expired token' }, 401),
        );
      }) as unknown as typeof fetch;
      return seen;
    };

    let access: string | null = 'stale';
    configureApiClient({
      baseUrl: '',
      clientPlatform: 'mobile',
      getAccessToken: () => access,
      setAccessToken: (token) => {
        access = token;
      },
      getRefreshToken: () => 'refresh-abc',
      setRefreshToken: () => undefined,
    });
    // React Native's XMLHttpRequest replays stored cookies unless the fetch says 'omit'.
    const native = credentialsSeen();
    await api.notifications.unreadCount();
    // The 401 call, the refresh, and the retry.
    expect(native).toEqual(['omit', 'omit', 'omit']);

    configureApiClient({ clientPlatform: 'web' });
    const web: (RequestCredentials | undefined)[] = [];
    globalThis.fetch = vi.fn((_url: string | URL, init?: RequestInit) => {
      web.push(init?.credentials);
      return Promise.resolve(jsonResponse({ expiresIn: 900, me }, 200));
    }) as unknown as typeof fetch;
    await api.login('coach@example.com', 'pw');
    expect(web).toEqual(['same-origin']);
  });

  it('web never sends the header', async () => {
    configureApiClient({ baseUrl: '', clientPlatform: 'web' });
    const seen = captureHeaders({ expiresIn: 900, me });

    await api.login('coach@example.com', 'pw');

    expect(seen).toHaveLength(1);
    expect(seen[0]?.[HEADER]).toBeUndefined();
  });

  it('native fails loudly when a sign-in response carries no access token', async () => {
    const setAccessToken = vi.fn();
    configureApiClient({ baseUrl: '', clientPlatform: 'mobile', setAccessToken });
    captureHeaders({ expiresIn: 900, me });

    await expect(api.login('coach@example.com', 'pw')).rejects.toThrow(/no access token/);
    expect(setAccessToken).not.toHaveBeenCalled();
  });
});

describe('contracts client — validation problems carry their field errors', () => {
  const failWith = async (errors: unknown) => {
    configureApiClient({ baseUrl: '', clientPlatform: 'web' });
    globalThis.fetch = vi.fn(() =>
      Promise.resolve(
        jsonResponse({ code: 'VALIDATION_FAILED', title: 'Invalid', status: 422, errors }, 422),
      ),
    );
    try {
      await api.notifications.unreadCount();
    } catch (e) {
      if (e instanceof ApiError) return e;
      throw e;
    }
    throw new Error('the request was expected to fail');
  };

  it('keeps errors that are an array of { pointer, detail } strings', async () => {
    const e = await failWith([{ pointer: '#/clientId', detail: 'Invalid UUID' }]);
    expect(e.errors).toEqual([{ pointer: '#/clientId', detail: 'Invalid UUID' }]);
  });

  it.each([
    ['a string', 'oops'],
    ['an object', { pointer: '#/id' }],
    ['an array with a non-object', [1]],
    ['an entry without a detail', [{ pointer: '#/id' }]],
    ['an entry with a non-string pointer', [{ pointer: 3, detail: 'x' }]],
    ['null', null],
  ])('drops errors that are %s, so a malformed body cannot throw later', async (_n, errors) => {
    const e = await failWith(errors);
    expect(e).toBeInstanceOf(ApiError);
    expect(e.errors).toBeUndefined();
  });
});

describe('contracts client — an error that says nothing about the save (O577)', () => {
  it.each([
    ['a dropped connection', () => new TypeError('Failed to fetch'), true],
    ['a time-out', () => new DOMException('timed out', 'TimeoutError'), true],
    ['a 502 from the gateway', () => new ApiError(502, 'UNKNOWN', 'Bad Gateway'), true],
    ['a 504 from the gateway', () => new ApiError(504, 'UNKNOWN', 'Gateway Timeout'), true],
    ['a 500', () => new ApiError(500, 'INTERNAL', 'x'), false],
    ['a 503', () => new ApiError(503, 'DATABASE_TIMEOUT', 'x'), false],
    ['a 422', () => new ApiError(422, 'VALIDATION_FAILED', 'x'), false],
  ])('%s', (_name, error, unanswered) => {
    expect(isUnanswered(error())).toBe(unanswered);
  });
});

describe('contracts client — food search', () => {
  it.each([
    [[], '/v1/foods'],
    [['rice & peas'], '/v1/foods?q=rice+%26+peas'],
    [['rice', 'c1'], '/v1/foods?q=rice&clientId=c1'],
    [[undefined, 'c1'], '/v1/foods?clientId=c1'],
  ] as const)('sends %j as %s', async (args, url) => {
    configureApiClient({ baseUrl: '', clientPlatform: 'web' });
    const fetchMock = vi.fn(() => Promise.resolve(jsonResponse({ items: [] }, 200)));
    globalThis.fetch = fetchMock;
    await api.foods.list(...args);
    expect(fetchMock).toHaveBeenCalledWith(url, expect.anything());
  });
});

describe('contracts client — a server that never answers', () => {
  const id = 'id-1';
  let sent: { url: string; method: string; signal: AbortSignal | undefined }[];

  const neverAnswers = (signal: AbortSignal | null | undefined): Promise<Response> =>
    new Promise((_resolve, reject) => {
      signal?.addEventListener('abort', () => reject(signal.reason as Error));
    });

  const serve = (answer: (url: string, signal?: AbortSignal | null) => Promise<Response>) => {
    globalThis.fetch = vi.fn((url: string, init?: RequestInit) => {
      sent.push({
        url,
        method: init?.method ?? 'GET',
        signal: init?.signal ?? undefined,
      });
      return answer(url, init?.signal);
    }) as unknown as typeof fetch;
  };

  const outcomeOf = (work: Promise<unknown>) => {
    const outcome = { state: 'waiting', error: undefined as unknown };
    work.then(
      () => {
        outcome.state = 'answered';
      },
      (error: unknown) => {
        outcome.state = 'failed';
        outcome.error = error;
      },
    );
    return outcome;
  };

  const expectLimit = async (work: Promise<unknown>, ms: number) => {
    const outcome = outcomeOf(work);
    await vi.advanceTimersByTimeAsync(ms - 1);
    expect(outcome.state).toBe('waiting');
    await vi.advanceTimersByTimeAsync(1);
    expect(outcome.state).toBe('failed');
    expect(isTimeout(outcome.error)).toBe(true);
    expect(outcome.error).not.toBeInstanceOf(ApiError);
  };

  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(AbortSignal, 'timeout').mockImplementation((ms) => {
      const controller = new AbortController();
      setTimeout(() => controller.abort(new DOMException('timed out', 'TimeoutError')), ms);
      return controller.signal;
    });
    sent = [];
    configureApiClient({ baseUrl: '', clientPlatform: 'web' });
    serve((_url, signal) => neverAnswers(signal));
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it.each([
    ['POST with a key', () => api.vitals.record(id, { weightKg: 80 })],
    ['POST without a key', () => api.notes.create(id, '<p>x</p>')],
    ['POST before sign-in', () => api.login('coach@example.com', 'pw')],
    ['PUT', () => api.dietary.put(id, [])],
    ['PATCH', () => api.plans.patch(id, [])],
    ['DELETE', () => api.plans.discard(id)],
  ] as const)('ends a save after 30 seconds: %s', async (_name, save) => {
    await expectLimit(save(), 30_000);
    expect(sent).toHaveLength(1);
  });

  it.each([
    ['a new plan', () => api.plans.generate(id)],
    ['new meals', () => api.plans.replaceMeals(id, { generationId: null })],
    ['a new meal', () => api.plans.regenerateMeal(id, 1, 0)],
    ['another option', () => api.plans.patch(id, [{ op: 'add-option', mealIndex: 0 }])],
    ['the check-in targets', () => api.checkIns.apply(id)],
  ] as const)("waits past the server's own 60 seconds for %s", async (_name, save) => {
    await expectLimit(save(), 65_000);
  });

  it.each([
    ['a list', () => api.notes.list(id)],
    ['the pulse', () => api.pulse()],
    ['a PDF', () => api.plans.dietPlanPdf(id)],
    ['the public settings', () => api.publicConfig()],
  ] as const)('ends a read after 30 seconds: %s', async (_name, read) => {
    await expectLimit(read(), 30_000);
    expect(sent).toHaveLength(1);
  });

  it('keeps a read that takes 25 seconds', async () => {
    serve(async () => {
      await new Promise((resolve) => setTimeout(resolve, 25_000));
      return jsonResponse({ items: [] }, 200);
    });
    const outcome = outcomeOf(api.notes.list(id));
    await vi.advanceTimersByTimeAsync(24_999);
    expect(outcome.state).toBe('waiting');
    await vi.advanceTimersByTimeAsync(1);
    expect(outcome.state).toBe('answered');
  });

  it('ends a read whose answer stops halfway', async () => {
    serve((_url, signal) =>
      Promise.resolve({
        ok: true,
        status: 200,
        json: () => neverAnswers(signal),
      } as unknown as Response),
    );
    await expectLimit(api.notes.list(id), 30_000);
  });

  it('a renewal without an answer ends every waiting call, signs nobody out, and still counts when it lands late', async () => {
    let token = 'old';
    let land: (response: Response) => void = () => undefined;
    let renewals = 0;
    const onAuthFailure = vi.fn();
    configureApiClient({
      clientPlatform: 'mobile',
      getAccessToken: () => token,
      setAccessToken: (next) => {
        token = next ?? 'cleared';
      },
      onAuthFailure,
    });
    globalThis.fetch = vi.fn((url: string, init?: RequestInit) => {
      if (url.endsWith('/v1/auth/refresh')) {
        renewals += 1;
        return new Promise<Response>((resolve) => {
          land = resolve;
        });
      }
      const headers = init?.headers as Record<string, string>;
      return Promise.resolve(
        headers.authorization === 'Bearer new'
          ? jsonResponse({ items: [] }, 200)
          : jsonResponse({ code: 'AUTH_REQUIRED', title: 'Expired' }, 401),
      );
    }) as unknown as typeof fetch;

    const waiting = [
      api.notes.list('a'),
      api.notes.list('b'),
      api.dietary.put(id, []),
      ensureFreshSession(),
    ].map(outcomeOf);
    await vi.advanceTimersByTimeAsync(30_000);
    expect(waiting.map((o) => [o.state, isTimeout(o.error)])).toEqual(
      waiting.map(() => ['failed', true]),
    );
    expect(renewals).toBe(1);
    expect(onAuthFailure).not.toHaveBeenCalled();
    expect(token).toBe('old');

    land(jsonResponse({ accessToken: 'new' }, 200));
    await vi.advanceTimersByTimeAsync(0);
    expect(token).toBe('new');
    await expect(api.notes.list('a')).resolves.toEqual({ items: [] });
    expect(renewals).toBe(1);
  });

  it('ends a save whose answer stops halfway', async () => {
    serve((_url, signal) =>
      Promise.resolve({
        ok: true,
        status: 200,
        json: () => neverAnswers(signal),
      } as unknown as Response),
    );
    await expectLimit(api.dietary.put(id, []), 30_000);
  });

  it('counts the refresh and the second try in the same 30 seconds', async () => {
    let saves = 0;
    serve(async (url, signal) => {
      if (url.endsWith('/v1/auth/refresh')) {
        await new Promise((resolve) => setTimeout(resolve, 10_000));
        return jsonResponse({}, 200);
      }
      saves += 1;
      return saves === 1
        ? jsonResponse({ code: 'AUTH_REQUIRED', title: 'Expired' }, 401)
        : neverAnswers(signal);
    });
    await expectLimit(api.dietary.put(id, []), 30_000);
    expect(saves).toBe(2);
  });

  it('stops waiting for a refresh without ending the refresh', async () => {
    serve((url, signal) =>
      url.endsWith('/v1/auth/refresh')
        ? neverAnswers(signal)
        : Promise.resolve(jsonResponse({ code: 'AUTH_REQUIRED', title: 'Expired' }, 401)),
    );
    await expectLimit(api.dietary.put(id, []), 30_000);
    const refresh = sent.find((call) => call.url.endsWith('/v1/auth/refresh'));
    expect(refresh).toBeDefined();
    expect(refresh?.signal?.aborted).toBe(false);
  });

  it('ends a refresh that never answers after 65 seconds, so the next try starts a new one', async () => {
    vi.stubGlobal('navigator', {});
    const refreshes = () => sent.filter((call) => call.url.endsWith('/v1/auth/refresh')).length;
    const onAuthFailure = vi.fn();
    configureApiClient({ onAuthFailure });
    let answers = false;
    serve((url, signal) => {
      if (url.endsWith('/v1/auth/refresh'))
        return answers ? Promise.resolve(jsonResponse({}, 200)) : neverAnswers(signal);
      return Promise.resolve(
        refreshes() > 1
          ? jsonResponse({ items: [] }, 200)
          : jsonResponse({ code: 'AUTH_REQUIRED', title: 'Expired' }, 401),
      );
    });
    await expectLimit(ensureFreshSession(), 30_000);
    await vi.advanceTimersByTimeAsync(10_000);
    const second = outcomeOf(ensureFreshSession());
    await vi.advanceTimersByTimeAsync(24_999);
    expect(second.state).toBe('waiting');
    expect(refreshes()).toBe(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(second.state).toBe('failed');
    expect(isTimeout(second.error)).toBe(true);
    expect(onAuthFailure).not.toHaveBeenCalled();
    answers = true;
    await expect(ensureFreshSession()).resolves.toBe(true);
    expect(refreshes()).toBe(2);
  });

  it('leaves no listener on the signal once the refresh has answered', async () => {
    vi.stubGlobal('navigator', {});
    const added = vi.spyOn(AbortSignal.prototype, 'addEventListener');
    const removed = vi.spyOn(AbortSignal.prototype, 'removeEventListener');
    serve(() => Promise.resolve(jsonResponse({}, 200)));
    await ensureFreshSession();
    expect(added).toHaveBeenCalledTimes(1);
    expect(removed.mock.calls[0]?.[1]).toBe(added.mock.calls[0]?.[1]);
  });

  it.each([422, 500])('ends an error answer (%i) that stops halfway as no answer', async (code) => {
    serve((_url, signal) =>
      Promise.resolve({
        ok: false,
        status: code,
        json: () => neverAnswers(signal),
      } as unknown as Response),
    );
    await expectLimit(api.notes.list(id), 30_000);
  });

  it('still reports the status of an error answer that is not JSON', async () => {
    serve(() => Promise.resolve(new Response('<html>', { status: 502 })));
    await expect(api.notes.list(id)).rejects.toMatchObject({ status: 502, code: 'UNKNOWN' });
  });

  it('leaves an answered save alone', async () => {
    serve(() => Promise.resolve(jsonResponse({ id }, 200)));
    const outcome = outcomeOf(api.dietary.put(id, []));
    await vi.advanceTimersByTimeAsync(60_000);
    expect(outcome.state).toBe('answered');
  });
});

describe('contracts client — the signal of a request', () => {
  it('ends on whichever comes first, the caller or the limit', () => {
    const caller = new AbortController();
    const signal = requestSignal({ signal: caller.signal });
    expect(signal.aborted).toBe(false);
    const left = new Error('the coach left');
    caller.abort(left);
    expect(signal.aborted).toBe(true);
    expect(signal.reason).toBe(left);
    expect(isTimeout(signal.reason)).toBe(false);
  });

  it('does not take a call that was cancelled on purpose for one that ran out of time', () => {
    const caller = new AbortController();
    const signal = requestSignal({ signal: caller.signal });
    caller.abort();
    expect((signal.reason as Error).name).toBe('AbortError');
    expect(isTimeout(signal.reason)).toBe(false);
  });

  it('keeps the limit when the caller passes a signal', async () => {
    const signal = requestSignal({ signal: new AbortController().signal, limitMs: 5 });
    await vi.waitFor(() => expect(signal.aborted).toBe(true));
    expect(isTimeout(signal.reason)).toBe(true);
  });
});

describe('contracts client — the same save again (O544)', () => {
  const HOUR = 3_600_000;
  const GOAL = {
    preset: 'LOSE',
    rate: 'STANDARD',
    startWeightKg: 87,
    targetWeightKg: 80,
    activityLevel: 1.55,
  } as const;
  type Answer = () => Promise<Response>;
  let keys: (string | undefined)[];
  let answers: Answer[];

  const lost: Answer = () => Promise.reject(new TypeError('Failed to fetch'));
  const status =
    (code: number): Answer =>
    () =>
      Promise.resolve(jsonResponse({ code: 'X', title: 'x', id: 'v1' }, code));
  const cutShort: Answer = () =>
    Promise.resolve({
      ok: true,
      status: 200,
      json: () => Promise.reject(new DOMException('timed out', 'TimeoutError')),
    } as unknown as Response);
  const weigh = (weightKg = 80, clientId = 'c1') =>
    api.vitals.record(clientId, { weightKg }).then(
      () => 'answered',
      () => 'failed',
    );
  const hint = (sessionExp: number, accessExp = 4_000_000_000) =>
    vi.stubGlobal('document', { cookie: `gymos_hint=${accessExp}.${sessionExp}` });

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] });
    keys = [];
    answers = [];
    configureApiClient({ baseUrl: '', clientPlatform: 'web' });
    globalThis.fetch = vi.fn((url: string, init?: RequestInit) => {
      if (url.includes('/v1/auth/')) return status(200)();
      keys.push((init?.headers as Record<string, string>)['idempotency-key']);
      return (answers.shift() ?? status(200))();
    }) as unknown as typeof fetch;
  });

  it.each([
    ['the connection dropped', lost],
    ['the answer stopped halfway', cutShort],
    ['a gateway answered 502', status(502)],
    ['a gateway answered 503', status(503)],
    ['a gateway answered 504', status(504)],
    ['the server stopped waiting', status(408)],
    ['there were too many requests', status(429)],
    ['the function crashed (500)', status(500)],
  ])('sends the same key again after %s', async (_name, answer) => {
    answers = [answer, answer];
    expect(await weigh()).toBe('failed');
    expect(await weigh()).toBe('failed');
    expect(await weigh()).toBe('answered');
    expect(keys[0]).toBeTruthy();
    expect(new Set(keys).size).toBe(1);
  });

  it('sends the same key again after a 401 that a refresh did not solve', async () => {
    vi.stubGlobal('navigator', {});
    answers = [lost, status(401), status(401)];
    expect(await weigh()).toBe('failed');
    expect(await weigh()).toBe('failed');
    expect(await weigh()).toBe('answered');
    expect(keys).toHaveLength(4);
    expect(new Set(keys).size).toBe(1);
  });

  it.each([
    ['it was saved', 200],
    ['it was refused', 422],
    ['it was in conflict', 409],
  ])('takes a new key once %s', async (_name, code) => {
    answers = [lost, status(code)];
    await weigh();
    await weigh();
    await weigh();
    expect(keys[1]).toBe(keys[0]);
    expect(keys[2]).not.toBe(keys[0]);
  });

  const stillRunning =
    (retryAfterSeconds?: unknown): Answer =>
    () =>
      Promise.resolve(
        jsonResponse({ code: 'IDEMPOTENCY_IN_PROGRESS', title: 'x', retryAfterSeconds }, 409),
      );

  it('asks again with the same key while the first request still runs, after the wait it was told', async () => {
    answers = [lost, stillRunning(2), stillRunning(3)];
    expect(await weigh()).toBe('failed');
    const again = weigh();
    await vi.advanceTimersByTimeAsync(1_900);
    expect(keys).toHaveLength(2);
    await vi.advanceTimersByTimeAsync(200);
    expect(keys).toHaveLength(3);
    await vi.advanceTimersByTimeAsync(2_800);
    expect(keys).toHaveLength(3);
    await vi.advanceTimersByTimeAsync(200);
    expect(await again).toBe('answered');
    expect(keys).toHaveLength(4);
    expect(new Set(keys).size).toBe(1);
  });

  it.each([undefined, null, 0, -5, 0.5, 'soon', '7'])(
    'waits 2 seconds when it was told to wait %j',
    async (told) => {
      answers = [stillRunning(told)];
      const saved = weigh();
      await vi.advanceTimersByTimeAsync(1_900);
      expect(keys).toHaveLength(1);
      await vi.advanceTimersByTimeAsync(200);
      expect(keys).toHaveLength(2);
      expect(await saved).toBe('answered');
    },
  );

  it.each([31, 120, 9_999_999, 1e12])(
    'waits 30 seconds when it was told to wait %d',
    async (told) => {
      answers = [stillRunning(told)];
      const saved = weigh();
      await vi.advanceTimersByTimeAsync(29_900);
      expect(keys).toHaveLength(1);
      await vi.advanceTimersByTimeAsync(200);
      expect(keys).toHaveLength(2);
      expect(await saved).toBe('answered');
    },
  );

  it('stops asking at the time limit as a save with no answer, and keeps the key', async () => {
    const limit = new AbortController();
    vi.spyOn(AbortSignal, 'timeout').mockReturnValueOnce(limit.signal);
    answers = [stillRunning(2)];
    const failed = api.vitals.record('c1', { weightKg: 80 }).catch((error: unknown) => error);
    await vi.advanceTimersByTimeAsync(1_000);
    limit.abort(new DOMException('timed out', 'TimeoutError'));
    expect(isUnanswered(await failed)).toBe(true);
    await vi.advanceTimersByTimeAsync(5_000);
    expect(keys).toHaveLength(1);
    expect(await weigh()).toBe('answered');
    expect(keys[1]).toBe(keys[0]);
  });

  it("asks again with the caller's own key too", async () => {
    answers = [stillRunning(2)];
    const made = api.intakeDrafts.create({ step: 1, data: {} }, 'own-key');
    await vi.advanceTimersByTimeAsync(2_000);
    await made;
    expect(keys).toEqual(['own-key', 'own-key']);
  });

  it('does not send the save again for another session that signed in meanwhile', async () => {
    hint(1);
    answers = [stillRunning(2)];
    const first = weigh();
    await vi.advanceTimersByTimeAsync(1_000);
    hint(2);
    await vi.advanceTimersByTimeAsync(2_000);
    expect(await first).toBe('failed');
    expect(keys).toHaveLength(1);
  });

  it.each([
    ['already saved', 409, 'ALREADY_SAVED'],
    ["its key was used for another request, in today's API", 409, 'IDEMPOTENCY_CONFLICT'],
    ['its key was used for another request', 422, 'IDEMPOTENCY_CONFLICT'],
  ])('is told at once that it was %s, and takes a new key', async (_name, code, problem) => {
    answers = [lost, () => Promise.resolve(jsonResponse({ code: problem, title: 'x' }, code))];
    await weigh();
    expect(await weigh()).toBe('failed');
    await weigh();
    expect(keys[1]).toBe(keys[0]);
    expect(keys[2]).not.toBe(keys[0]);
  });

  it('takes a new key for another body or another path', async () => {
    answers = [lost, lost, lost];
    await weigh(80);
    await weigh(81);
    await weigh(80, 'c2');
    expect(new Set(keys).size).toBe(3);
  });

  it('keeps the key when the session is refreshed between the tries', async () => {
    vi.stubGlobal('navigator', {});
    answers = [lost, status(401), status(200)];
    hint(5_000_000_000);
    await weigh();
    hint(5_000_000_000, 4_000_000_900);
    expect(await weigh()).toBe('answered');
    expect(keys).toHaveLength(3);
    expect(new Set(keys).size).toBe(1);
  });

  it.each([
    ['a sign-out', () => api.logout()],
    ['a sign-out everywhere', () => api.logoutAll()],
    ['a sign-in', () => api.login('other@example.com', 'pw')],
  ])('forgets every key on %s, on web and native', async (_name, change) => {
    for (const clientPlatform of ['web', 'mobile'] as const) {
      keys = [];
      answers = [lost];
      configureApiClient({ clientPlatform, setAccessToken: () => undefined });
      globalThis.fetch = vi.fn((url: string, init?: RequestInit) => {
        if (url.includes('/v1/auth/'))
          return Promise.resolve(jsonResponse({ accessToken: 't', ok: true }, 200));
        keys.push((init?.headers as Record<string, string>)['idempotency-key']);
        return (answers.shift() ?? status(200))();
      }) as unknown as typeof fetch;
      await weigh();
      await change();
      await weigh();
      expect(keys[1], clientPlatform).not.toBe(keys[0]);
    }
  });

  it('does not use a key again after another tab signed in to another session', async () => {
    answers = [lost];
    hint(5_000_000_000);
    await weigh();
    hint(5_000_000_777);
    await weigh();
    expect(keys[1]).not.toBe(keys[0]);
  });

  it('forgets every key when the session ends for good', async () => {
    let token: string | null = 'old';
    configureApiClient({
      clientPlatform: 'mobile',
      getAccessToken: () => token,
      setAccessToken: (next) => {
        token = next;
      },
    });
    globalThis.fetch = vi.fn((url: string, init?: RequestInit) => {
      if (url.includes('/v1/auth/'))
        return Promise.resolve(jsonResponse({ code: 'AUTH_REQUIRED', title: 'Ended' }, 401));
      const key = (init?.headers as Record<string, string>)['idempotency-key'];
      if (key === undefined) return status(401)();
      keys.push(key);
      return (answers.shift() ?? status(200))();
    }) as unknown as typeof fetch;
    answers = [lost];
    await weigh();
    await api.notes.list('c1').catch(() => undefined);
    await weigh();
    expect(keys[1]).not.toBe(keys[0]);
  });

  it('uses a key for an hour from its first try, no longer', async () => {
    answers = [lost, lost, lost];
    await weigh();
    vi.advanceTimersByTime(HOUR - 1);
    await weigh();
    vi.advanceTimersByTime(1);
    await weigh();
    expect(keys[1]).toBe(keys[0]);
    expect(keys[2]).not.toBe(keys[0]);
  });

  it.each([
    ['answered', status(200)],
    ['lost too', lost],
  ])('takes a new key for 87.1, 87.5, 87.1 when the middle one is %s', async (_name, middle) => {
    answers = [lost, middle, status(200)];
    await weigh(87.1);
    await weigh(87.5);
    await weigh(87.1);
    expect(new Set(keys).size).toBe(3);
  });

  it.each([
    ['an edit of the client', () => api.clients.update('c1', { name: 'New' })],
    ['a goal', () => api.goals.saveActive('c1', GOAL)],
    ['a note', () => api.notes.create('c1', 'Slept badly')],
    ['the end of a goal', () => api.goals.setStatus('g1', 'ACHIEVED')],
    ['a deleted draft', () => api.plans.discard('p1')],
    ['a weigh-in of another client', () => api.vitals.record('c2', { weightKg: 60 })],
  ])('takes a new key after %s in between', async (_name, other) => {
    answers = [lost];
    await weigh();
    await other();
    await weigh();
    expect(keys.at(-1)).toBeTruthy();
    expect(keys.at(-1)).not.toBe(keys[0]);
  });

  it('takes a new key when another save was sent while the first was under way', async () => {
    let drop: (error: Error) => void = () => undefined;
    answers = [
      () =>
        new Promise((_resolve, reject) => {
          drop = reject;
        }),
    ];
    const first = weigh(80);
    await vi.waitFor(() => expect(keys).toHaveLength(1));
    await weigh(81);
    drop(new TypeError('Failed to fetch'));
    expect(await first).toBe('failed');
    await weigh(80);
    expect(new Set(keys).size).toBe(3);
  });

  it('keeps the key when only reads came in between', async () => {
    answers = [lost];
    await weigh();
    await api.notes.list('c1');
    await api.vitals.list('c1');
    await weigh();
    expect(keys.at(-1)).toBe(keys[0]);
  });

  it('sends no key with a goal, which replaces the one goal the client has', async () => {
    answers = [lost];
    await api.goals.saveActive('c1', GOAL).catch(() => undefined);
    await api.goals.saveActive('c1', { ...GOAL, targetWeightKg: 75 });
    await api.goals.saveActive('c1', GOAL);
    expect(keys).toEqual([undefined, undefined, undefined]);
  });
});

describe('contracts client — one save for a whole plan', () => {
  const calls: { url: string; key: string | undefined; body: unknown }[] = [];
  const ops = [{ op: 'remove' as const, itemId: 'i1' }];
  const shown = [{ id: 'i1', foodId: 'f1', portionGrams: 50 }];
  beforeEach(() => {
    calls.length = 0;
    configureApiClient({ baseUrl: '', getAccessToken: () => null });
    globalThis.fetch = vi.fn((url: string, init?: RequestInit) => {
      calls.push({
        url,
        key: new Headers(init?.headers).get('idempotency-key') ?? undefined,
        body: JSON.parse(init?.body as string),
      });
      return Promise.resolve(jsonResponse({ plan: { id: 'p1' }, items: [] }, 200));
    }) as unknown as typeof fetch;
  });
  it('carries the plan on screen and the key it was handed, also after a check', async () => {
    await api.plans.patch('p1', ops, shown, 'k1');
    await api.plans.check('p1', ops, shown);
    await api.plans.patch('p1', ops, shown, 'k1');
    expect(calls).toEqual([
      { url: '/v1/meal-plans/p1', key: 'k1', body: { ops, shown } },
      { url: '/v1/meal-plans/p1/check', key: undefined, body: { ops, shown } },
      { url: '/v1/meal-plans/p1', key: 'k1', body: { ops, shown } },
    ]);
  });
  it('a single change is sent as before: no key, nothing to compare', async () => {
    await api.plans.patch('p1', ops);
    expect(calls).toEqual([{ url: '/v1/meal-plans/p1', key: undefined, body: { ops } }]);
  });
});

describe('contracts client — a note', () => {
  it('sends a request key with a note only when it is given one', async () => {
    const keys: (string | null)[] = [];
    configureApiClient({ baseUrl: '' });
    vi.stubGlobal(
      'fetch',
      vi.fn((_url: string | URL, init?: RequestInit) => {
        keys.push(new Headers(init?.headers).get('idempotency-key'));
        return Promise.resolve(jsonResponse({}, 200));
      }),
    );

    await api.notes.create('c1', '<p>x</p>');
    await api.notes.create('c1', '<p>x</p>', '2026-12-25T10:00:00.000Z', 'k1');

    expect(keys).toEqual([null, 'k1']);
  });

  it('sends the time a note was written only when it is given', async () => {
    const sent: unknown[] = [];
    configureApiClient({ baseUrl: '' });
    vi.stubGlobal(
      'fetch',
      vi.fn((_url: string | URL, init?: RequestInit) => {
        sent.push(requestBody(init));
        return Promise.resolve(jsonResponse({}, 200));
      }),
    );

    await api.notes.create('c1', '<p>x</p>');
    await api.notes.create('c1', '<p>y</p>', '2026-12-25T10:00:00.000Z');

    expect(sent).toEqual([
      { body: '<p>x</p>' },
      { body: '<p>y</p>', writtenAt: '2026-12-25T10:00:00.000Z' },
    ]);
  });
});

describe('contracts client: the snacks of a plan', () => {
  it('sends the plan on screen, and the same key again after no answer', async () => {
    const sent: { url: string; key: string | null; body: unknown }[] = [];
    configureApiClient({ baseUrl: '' });
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string | URL, init?: RequestInit) => {
        sent.push({
          url: String(url),
          key: new Headers(init?.headers).get('idempotency-key'),
          body: requestBody(init),
        });
        return sent.length === 1
          ? Promise.reject(new TypeError('no connection'))
          : Promise.resolve(jsonResponse({}, 200));
      }),
    );
    const shown = [{ id: 'i1', foodId: 'f1', portionGrams: 50 }];
    const add = { mealCount: 3 as const, shown, override: { reason: 'Seen by a doctor' } };
    const remove = { mealCount: 4 as const, mealIndex: 2, shown };

    await expect(api.plans.addSnack('p1', add)).rejects.toThrow();
    await api.plans.addSnack('p1', add);
    await api.plans.removeSnack('p1', remove);

    expect(sent).toMatchObject([
      { url: '/v1/meal-plans/p1/snacks', body: add },
      { url: '/v1/meal-plans/p1/snacks', body: add },
      { url: '/v1/meal-plans/p1/snacks/remove', body: remove },
    ]);
    expect(sent[0]?.key).toEqual(expect.any(String));
    expect(sent[1]?.key).toBe(sent[0]?.key);
    expect(sent[2]?.key).toEqual(expect.any(String));
  });
});

describe('contracts client: the reason for one new meal or option', () => {
  it('sends it', async () => {
    const sent: unknown[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn((_url: string | URL, init?: RequestInit) => {
        sent.push(requestBody(init));
        return Promise.resolve(jsonResponse({}, 200));
      }),
    );
    const override = { reason: 'Seen by a doctor' };
    const ops = [{ op: 'add-option' as const, mealIndex: 0, override }];

    await api.plans.regenerateMeal('p1', 1, 0, undefined, override);
    await api.plans.patch('p1', ops);

    expect(sent).toEqual([{ override }, { ops }]);
  });
});

describe('contracts client: a new draft from the live plan', () => {
  it('sends the reason, and the same key again after no answer', async () => {
    const sent: { url: string; key: string | null; body: unknown }[] = [];
    configureApiClient({ baseUrl: '' });
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string | URL, init?: RequestInit) => {
        sent.push({
          url: String(url),
          key: new Headers(init?.headers).get('idempotency-key'),
          body: requestBody(init),
        });
        return sent.length === 1
          ? Promise.reject(new TypeError('no connection'))
          : Promise.resolve(jsonResponse({}, 200));
      }),
    );
    const body = { override: { reason: 'Seen by a doctor' } };

    await expect(api.plans.startNewDraft('p1', body)).rejects.toThrow();
    await api.plans.startNewDraft('p1', body);

    const key: unknown = expect.any(String);
    expect(sent).toEqual([
      { url: '/v1/meal-plans/p1/draft', key, body },
      { url: '/v1/meal-plans/p1/draft', key: sent[0]?.key, body },
    ]);
  });
});
