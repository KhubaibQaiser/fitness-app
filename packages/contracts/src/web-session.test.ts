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
