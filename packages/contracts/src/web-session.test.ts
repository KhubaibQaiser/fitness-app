import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SESSION_HINT_COOKIE } from '@gymos/core';

/**
 * ADR-0029 Z2: the web client holds no token, and `ensureFreshSession()` is its one refresh path.
 * A fake `document` stands in for the browser's cookie jar: the fake server writes the hint into it
 * the way a `Set-Cookie` would.
 */

const jsonResponse = (body: unknown, status: number): Response =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });

const unauthorized = () => jsonResponse({ code: 'AUTH_REQUIRED', title: 'Sign in' }, 401);

const nowSec = () => Math.floor(Date.now() / 1000);
const hint = (accessExp: number, sessionExp = nowSec() + 30 * 24 * 3600) =>
  `${SESSION_HINT_COOKIE}=${accessExp}.${sessionExp}`;

type FakeDocument = {
  cookie: string;
  visibilityState: 'visible' | 'hidden';
  addEventListener: ReturnType<typeof vi.fn>;
};

const browser = (cookie = ''): FakeDocument => {
  const doc: FakeDocument = { cookie, visibilityState: 'visible', addEventListener: vi.fn() };
  vi.stubGlobal('document', doc);
  return doc;
};

/** One Web Locks queue, shared by every client instance (tab) in the test. */
const sharedLocks = () => {
  let tail: Promise<unknown> = Promise.resolve();
  return {
    request: (_name: string, callback: () => unknown) => {
      const run = tail.then(callback);
      // The lock frees whatever the holder's outcome; the holder's caller sees its error.
      tail = run.then(
        () => undefined,
        () => undefined,
      );
      return run;
    },
  };
};

const loadTab = async () => {
  vi.resetModules();
  const client = await import('./client');
  client.configureApiClient({ baseUrl: '', clientPlatform: 'web' });
  return client;
};

type Call = { path: string; headers: Record<string, string> };

/**
 * A fake API: `/v1/auth/refresh` answers with `refresh()`; every other call is 200 once the
 * session is fresh and 401 before.
 */
const server = (
  doc: FakeDocument | null,
  refresh: (n: number) => Response = () => jsonResponse({ accessToken: 'body-token' }, 200),
  initiallyFresh = false,
) => {
  const calls: Call[] = [];
  let fresh = initiallyFresh;
  let refreshes = 0;
  globalThis.fetch = vi.fn(async (url: string | URL, init?: RequestInit) => {
    const path = String(url);
    calls.push({ path, headers: { ...(init?.headers as Record<string, string>) } });
    if (path.endsWith('/v1/auth/refresh')) {
      refreshes += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      const response = refresh(refreshes);
      if (response.ok) {
        fresh = true;
        if (doc) doc.cookie = hint(nowSec() + 900);
      } else if (response.status === 401 && doc) {
        doc.cookie = '';
      }
      return response;
    }
    if (path.endsWith('/v1/auth/login')) {
      fresh = true;
      if (doc) doc.cookie = hint(nowSec() + 900);
      return jsonResponse({ accessToken: 'body-token', refreshToken: 'body-refresh' }, 200);
    }
    return fresh ? jsonResponse({ count: 3 }, 200) : unauthorized();
  }) as unknown as typeof fetch;
  return { calls, refreshes: () => refreshes };
};

beforeEach(() => {
  vi.restoreAllMocks();
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('web client holds no token (ADR-0029 Z2)', () => {
  it('sends no Authorization header after a login that returned tokens in the body', async () => {
    browser();
    const { api } = await loadTab();
    const { calls } = server(null);

    await api.login('coach@pilot.local', 'any-password');
    await api.notifications.unreadCount();

    expect(calls.map((call) => call.path)).toEqual([
      '/v1/auth/login',
      '/v1/notifications/unread-count',
    ]);
    for (const call of calls) expect(call.headers.authorization).toBeUndefined();
  });

  it('ignores a token hook on web', async () => {
    const { api, configureApiClient } = await loadTab();
    configureApiClient({ getAccessToken: () => 'stale-token' });
    const { calls } = server(null, undefined, true);

    await api.notifications.unreadCount();

    expect(calls[0]?.headers.authorization).toBeUndefined();
  });

  it('sends no refresh token in the refresh body', async () => {
    const { api, configureApiClient } = await loadTab();
    configureApiClient({ getRefreshToken: () => 'refresh-abc' });
    const sent: unknown[] = [];
    server(null);
    const serve = globalThis.fetch;
    globalThis.fetch = vi.fn((url: string | URL, init?: RequestInit) => {
      if (String(url).endsWith('/v1/auth/refresh')) sent.push(init?.body);
      return serve(url, init);
    }) as unknown as typeof fetch;

    await api.notifications.unreadCount();

    expect(sent).toEqual(['{}']);
  });
});

describe('ensureFreshSession (ADR-0029 Z2)', () => {
  it('turns N parallel 401s into one refresh, and retries each request once', async () => {
    const { api } = await loadTab();
    const { calls, refreshes } = server(null);

    const results = await Promise.all(
      Array.from({ length: 5 }, () => api.notifications.unreadCount()),
    );

    expect(refreshes()).toBe(1);
    expect(results).toEqual(Array.from({ length: 5 }, () => ({ count: 3 })));
    // 5 first tries, 1 refresh, 5 retries.
    expect(calls).toHaveLength(11);
  });

  it('two tabs sharing the lock refresh once between them', async () => {
    const doc = browser(hint(nowSec() - 10));
    vi.stubGlobal('navigator', { locks: sharedLocks() });
    const tabA = await loadTab();
    const tabB = await loadTab();
    const { refreshes } = server(doc);

    const [a, b] = await Promise.all([
      tabA.api.notifications.unreadCount(),
      tabB.api.notifications.unreadCount(),
    ]);

    expect(refreshes()).toBe(1);
    expect(a).toEqual({ count: 3 });
    expect(b).toEqual({ count: 3 });
  });

  it('without navigator.locks it still refreshes once per tab (the in-tab single flight)', async () => {
    const doc = browser(hint(nowSec() - 10));
    vi.stubGlobal('navigator', {});
    const { api } = await loadTab();
    const { refreshes } = server(doc);

    await Promise.all([api.notifications.unreadCount(), api.notifications.unreadCount()]);

    expect(refreshes()).toBe(1);
  });

  it('REFRESH_RACE waits and refreshes once more, then retries the request', async () => {
    const { api } = await loadTab();
    const { refreshes } = server(null, (n) =>
      n === 1 ? jsonResponse({ code: 'REFRESH_RACE', title: 'Retry' }, 401) : jsonResponse({}, 200),
    );

    await expect(api.notifications.unreadCount()).resolves.toEqual({ count: 3 });
    expect(refreshes()).toBe(2);
  });

  it('REFRESH_RACE twice gives up without signing out', async () => {
    const onAuthFailure = vi.fn();
    const { api, configureApiClient } = await loadTab();
    configureApiClient({ onAuthFailure });
    const { refreshes } = server(null, () =>
      jsonResponse({ code: 'REFRESH_RACE', title: 'Retry' }, 401),
    );

    await expect(api.notifications.unreadCount()).rejects.toMatchObject({ status: 401 });
    expect(refreshes()).toBe(2);
    expect(onAuthFailure).not.toHaveBeenCalled();
  });

  it('a failed refresh signs out once: later requests do not refresh again until a sign-in', async () => {
    const doc = browser(hint(nowSec() + 900));
    const onAuthFailure = vi.fn();
    const { api, configureApiClient } = await loadTab();
    configureApiClient({ onAuthFailure });
    const { refreshes } = server(doc, () => unauthorized());

    await Promise.all([
      expect(api.notifications.unreadCount()).rejects.toMatchObject({ status: 401 }),
      expect(api.notifications.list()).rejects.toMatchObject({ status: 401 }),
    ]);
    await expect(api.notifications.unreadCount()).rejects.toMatchObject({ status: 401 });
    await expect(api.me.get()).rejects.toMatchObject({ status: 401 });

    expect(refreshes()).toBe(1);
    expect(onAuthFailure).toHaveBeenCalledTimes(1);

    // A new sign-in allows refreshing again.
    await api.login('coach@pilot.local', 'any-password');
    doc.cookie = hint(nowSec() - 10);
    await expect(api.notifications.unreadCount()).resolves.toEqual({ count: 3 });
    expect(refreshes()).toBe(2);
  });

  it('a session started in another tab (a new hint) lifts the signed-out flag', async () => {
    const doc = browser(hint(nowSec() + 900));
    const { api } = await loadTab();
    let refreshOk = false;
    const { refreshes } = server(doc, () => (refreshOk ? jsonResponse({}, 200) : unauthorized()));

    await expect(api.notifications.unreadCount()).rejects.toMatchObject({ status: 401 });
    expect(refreshes()).toBe(1);

    refreshOk = true;
    doc.cookie = hint(nowSec() - 10);
    await expect(api.notifications.unreadCount()).resolves.toEqual({ count: 3 });
    expect(refreshes()).toBe(2);
  });

  it('an expired hint refreshes before the first request', async () => {
    const doc = browser(hint(nowSec() - 10));
    const { api } = await loadTab();
    const { calls } = server(doc);

    await expect(api.notifications.unreadCount()).resolves.toEqual({ count: 3 });

    expect(calls.map((call) => call.path)).toEqual([
      '/v1/auth/refresh',
      '/v1/notifications/unread-count',
    ]);
  });

  it('a refresh before the request is its one refresh: a 401 after it is returned as is', async () => {
    const doc = browser(hint(nowSec() - 10));
    const { api } = await loadTab();
    const { refreshes } = server(doc);
    const serve = globalThis.fetch;
    globalThis.fetch = vi.fn((url: string | URL, init?: RequestInit) =>
      String(url).endsWith('/v1/auth/refresh') ? serve(url, init) : Promise.resolve(unauthorized()),
    ) as unknown as typeof fetch;

    await expect(api.notifications.unreadCount()).rejects.toMatchObject({ status: 401 });
    expect(refreshes()).toBe(1);
  });

  it('never refreshes while the hint says signed-out', async () => {
    browser(`${SESSION_HINT_COOKIE}=signed-out`);
    const { api, ensureFreshSession } = await loadTab();
    const { refreshes } = server(null);

    await expect(api.notifications.unreadCount()).rejects.toMatchObject({ status: 401 });
    await expect(ensureFreshSession()).resolves.toBe(false);
    expect(refreshes()).toBe(0);
  });

  it('refreshes about 60 s before accessExp while the tab is visible', async () => {
    vi.useFakeTimers({ now: new Date('2026-12-13T10:00:00Z') });
    const doc = browser(hint(nowSec() + 120));
    const { api } = await loadTab();
    const { refreshes } = server(doc, undefined, true);

    await api.notifications.unreadCount();
    await vi.advanceTimersByTimeAsync(55_000);
    expect(refreshes()).toBe(0);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(refreshes()).toBe(1);
  });

  it('a client clock far ahead of the server does not loop: at most 1 refresh inside the 30 s gap', async () => {
    vi.useFakeTimers({ now: new Date('2026-12-13T10:00:00Z') });
    // The client clock runs 20 min ahead, so every hint the server writes is already in the past.
    const doc = browser(hint(nowSec() - 1200));
    const { api } = await loadTab();
    let refreshes = 0;
    globalThis.fetch = vi.fn((url: string | URL) => {
      if (String(url).endsWith('/v1/auth/refresh')) {
        refreshes += 1;
        doc.cookie = hint(nowSec() - 300);
        return Promise.resolve(jsonResponse({}, 200));
      }
      return Promise.resolve(jsonResponse({ count: 3 }, 200));
    }) as unknown as typeof fetch;

    await api.notifications.unreadCount();
    expect(refreshes).toBe(1);

    // Neither the proactive timer nor sequential requests refresh again inside the gap.
    await vi.advanceTimersByTimeAsync(10_000);
    for (let i = 0; i < 3; i += 1) await api.notifications.unreadCount();
    await vi.advanceTimersByTimeAsync(19_000);
    expect(refreshes).toBe(1);
  });

  it('a 401 inside the gap still refreshes, once per request', async () => {
    vi.useFakeTimers({ now: new Date('2026-12-13T10:00:00Z') });
    const doc = browser(hint(nowSec() - 1200));
    const { api } = await loadTab();
    let refreshes = 0;
    let fresh = false;
    globalThis.fetch = vi.fn((url: string | URL) => {
      if (String(url).endsWith('/v1/auth/refresh')) {
        refreshes += 1;
        fresh = true;
        doc.cookie = hint(nowSec() - 300);
        return Promise.resolve(jsonResponse({}, 200));
      }
      return Promise.resolve(fresh ? jsonResponse({ count: 3 }, 200) : unauthorized());
    }) as unknown as typeof fetch;

    await api.notifications.unreadCount();
    expect(refreshes).toBe(1);
    fresh = false;
    await expect(api.notifications.unreadCount()).resolves.toEqual({ count: 3 });
    expect(refreshes).toBe(2);
  });

  it('a hidden tab waits for visibilitychange instead of refreshing', async () => {
    vi.useFakeTimers({ now: new Date('2026-12-13T10:00:00Z') });
    const doc = browser(hint(nowSec() + 120));
    doc.visibilityState = 'hidden';
    const { api } = await loadTab();
    const { refreshes } = server(doc, undefined, true);

    await api.notifications.unreadCount();
    await vi.advanceTimersByTimeAsync(65_000);

    expect(refreshes()).toBe(0);
    expect(doc.addEventListener).toHaveBeenCalledWith('visibilitychange', expect.any(Function), {
      once: true,
    });
  });
});

describe('sign-out without a GET (ADR-0029 Z5)', () => {
  /** A fake API that may be offline; a logout that arrives revokes and clears the hint, as its Set-Cookie would. */
  const api = (doc: FakeDocument) => {
    const state = { online: false, logouts: 0, refreshes: 0, revoked: false };
    globalThis.fetch = vi.fn((url: string | URL) => {
      const path = String(url);
      if (!state.online) return Promise.reject(new TypeError('Failed to fetch'));
      if (path.endsWith('/v1/auth/logout')) {
        state.logouts += 1;
        state.revoked = true;
        doc.cookie = '';
        return Promise.resolve(jsonResponse({ ok: true }, 200));
      }
      if (path.endsWith('/v1/auth/refresh')) state.refreshes += 1;
      return Promise.resolve(unauthorized());
    }) as unknown as typeof fetch;
    return state;
  };

  it('a failed logout marks the browser signed out; a reload does not refresh; the next online load revokes', async () => {
    const doc = browser(hint(nowSec() - 10));
    const state = api(doc);
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    const tab = await loadTab();
    await expect(tab.api.logout()).rejects.toBeInstanceOf(TypeError);
    tab.markSignedOut();
    expect(tab.currentSessionHint()).toEqual({ kind: 'signed-out' });

    // A reload while still offline: the pending logout fails again and the hint stays; nothing refreshes.
    const reload = await loadTab();
    await reload.retryPendingSignOut();
    await expect(reload.api.me.get()).rejects.toBeInstanceOf(TypeError);
    expect(reload.currentSessionHint()).toEqual({ kind: 'signed-out' });
    expect(state.refreshes).toBe(0);

    // Online again: this load sends the logout first; the API revokes and clears every cookie.
    state.online = true;
    const online = await loadTab();
    await online.retryPendingSignOut();
    expect(state.logouts).toBe(1);
    expect(state.revoked).toBe(true);
    expect(online.currentSessionHint()).toBeNull();
    expect(state.refreshes).toBe(0);
  });

  it('a load without a signed-out hint sends no logout', async () => {
    const doc = browser(hint(nowSec() + 900));
    const state = api(doc);
    state.online = true;
    const tab = await loadTab();
    await tab.retryPendingSignOut();
    expect(state.logouts).toBe(0);
  });

  it('a sign-in waits for the pending logout, so its reply cannot clear the new session', async () => {
    const doc = browser(`${SESSION_HINT_COOKIE}=signed-out`);
    const order: string[] = [];
    let answerLogout: () => void = () => undefined;
    globalThis.fetch = vi.fn((url: string | URL) => {
      const path = String(url);
      order.push(path);
      if (path.endsWith('/v1/auth/logout'))
        return new Promise<Response>((resolve) => {
          answerLogout = () => {
            doc.cookie = '';
            resolve(jsonResponse({ ok: true }, 200));
          };
        });
      doc.cookie = hint(nowSec() + 900);
      return Promise.resolve(jsonResponse({ accessToken: 'x' }, 200));
    }) as unknown as typeof fetch;

    const tab = await loadTab();
    void tab.retryPendingSignOut();
    const login = tab.api.login('coach@pilot.local', 'any-password');
    await new Promise((resolve) => setTimeout(resolve, 5));
    expect(order).toEqual(['/v1/auth/logout']);
    answerLogout();
    await login;
    expect(order).toEqual(['/v1/auth/logout', '/v1/auth/login']);
    expect(tab.currentSessionHint()?.kind).toBe('session');
  });

  it('a tab waiting on the refresh lock while another tab signs out does not refresh or sign out again', async () => {
    const doc = browser(hint(nowSec() - 10));
    const locks = sharedLocks();
    vi.stubGlobal('navigator', { locks });
    const onAuthFailure = vi.fn();
    const tab = await loadTab();
    tab.configureApiClient({ onAuthFailure });
    const { refreshes } = server(doc, () => unauthorized());

    // Another tab holds the lock while it signs out; its logout clears the hint.
    let release: () => void = () => undefined;
    void locks.request('gymos-refresh', () => new Promise<void>((resolve) => (release = resolve)));
    const waiting = tab.api.notifications.unreadCount();
    await new Promise((resolve) => setTimeout(resolve, 0));
    doc.cookie = '';
    release();

    await expect(waiting).rejects.toMatchObject({ status: 401 });
    expect(refreshes()).toBe(0);
    expect(onAuthFailure).not.toHaveBeenCalled();
    // And it stays signed out: a later request does not refresh either.
    await expect(tab.api.notifications.unreadCount()).rejects.toMatchObject({ status: 401 });
    expect(refreshes()).toBe(0);
  });
});

describe('a call with a time limit while the session refresh stalls (O477)', () => {
  const draft = { step: 1, data: {} };
  const stalledRefresh = () => {
    let finish: () => void = () => undefined;
    const paths: string[] = [];
    let isFresh = false;
    let refreshSignal: AbortSignal | null | undefined;
    globalThis.fetch = vi.fn(async (url: string | URL, init?: RequestInit) => {
      paths.push(String(url));
      if (String(url).endsWith('/v1/auth/refresh')) {
        refreshSignal = init?.signal;
        await new Promise<void>((resolve) => {
          finish = resolve;
        });
        isFresh = true;
        return jsonResponse({}, 200);
      }
      return isFresh ? jsonResponse({ count: 3 }, 200) : unauthorized();
    }) as unknown as typeof fetch;
    return { paths, finish: () => finish(), refreshSignal: () => refreshSignal };
  };

  it.each([
    ['before the call, its token expired', -10],
    ['after a 401', 900],
  ])('stops waiting %s, and every other caller still gets the refresh', async (_when, accessIn) => {
    vi.stubGlobal('navigator', {});
    browser(hint(nowSec() + accessIn));
    const { api } = await loadTab();
    const { paths, finish, refreshSignal } = stalledRefresh();
    const limit = new AbortController();
    const save = api.intakeDrafts.update('d1', draft, limit.signal);
    const gaveUp = expect(save).rejects.toMatchObject({ name: 'TimeoutError' });
    const other = api.notifications.unreadCount();
    await vi.waitFor(() => expect(paths).toContain('/v1/auth/refresh'));
    limit.abort(new DOMException('timed out', 'TimeoutError'));
    await gaveUp;
    expect(refreshSignal()?.aborted).toBe(false);
    finish();
    await expect(other).resolves.toEqual({ count: 3 });
    expect(paths.filter((p) => p.endsWith('/v1/auth/refresh'))).toHaveLength(1);
  });
});
