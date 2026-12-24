import { afterEach, describe, expect, it, vi } from 'vitest';
import { SESSION_HINT_COOKIE } from '@gymos/core';

const json = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

const nowSec = () => Math.floor(Date.now() / 1000);
const hint = (accessExp: number) => `${SESSION_HINT_COOKIE}=${accessExp}.${nowSec() + 86_400}`;
const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const REFRESH = '/v1/auth/refresh';
const CHANGE = '/v1/auth/password/change';
const COUNT = '/v1/notifications/unread-count';
const input = { currentPassword: 'current-password', newPassword: 'another-password' };
const wrong = () => json({ code: 'WRONG_CURRENT_PASSWORD', title: 'Incorrect' }, 422);
const signIn = () => json({ code: 'AUTH_REQUIRED', title: 'Sign in' }, 401);

const locks = () => {
  let tail: Promise<unknown> = Promise.resolve();
  return {
    request: (_name: string, ...rest: [() => unknown] | [LockOptions, () => unknown]) => {
      const [options, callback] = rest.length === 1 ? [{}, rest[0]] : rest;
      const run = tail.then(() => {
        options.signal?.throwIfAborted();
        return callback();
      });
      tail = run.then(
        () => undefined,
        () => undefined,
      );
      return run;
    },
  };
};

const PASSWORD_LIMIT_MS = 20_000;

const passwordLimit = () => {
  const limit = new AbortController();
  const real = AbortSignal.timeout.bind(AbortSignal);
  const timeout = vi
    .spyOn(AbortSignal, 'timeout')
    .mockImplementation((ms) => (ms === PASSWORD_LIMIT_MS ? limit.signal : real(ms)));
  return { limit, timeout };
};

type Answer = (call: number) => Response;

const setup = async (
  platform: 'web' | 'mobile',
  answers: { change: Answer; refresh?: Answer; count?: Answer },
  cookie = hint(nowSec() + 900),
) => {
  const doc = { cookie, visibilityState: 'visible', addEventListener: vi.fn() };
  const tokens = { access: 'access-1', refresh: 'refresh-1' };
  if (platform === 'web') {
    vi.stubGlobal('document', doc);
    vi.stubGlobal('navigator', { locks: locks() });
  }
  const log: string[] = [];
  const seen: Record<string, number> = {};
  const running = { session: 0, most: 0 };
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      const session = url !== COUNT;
      const call = (seen[url] = (seen[url] ?? 0) + 1);
      log.push(url);
      if (session) running.most = Math.max(running.most, (running.session += 1));
      await pause(session ? 10 : 1);
      if (session) running.session -= 1;
      const respond: Record<string, Answer | undefined> = {
        [REFRESH]: answers.refresh,
        [CHANGE]: answers.change,
        [COUNT]: answers.count,
      };
      const response =
        respond[url]?.(call) ?? json({ accessToken: `after-${url}`, refreshToken: 'r', count: 1 });
      if (session && response.ok) doc.cookie = hint(nowSec() + 900 + log.length);
      return response;
    }),
  );
  vi.resetModules();
  const client = await import('./client');
  const onAuthFailure = vi.fn();
  client.configureApiClient({
    baseUrl: '',
    clientPlatform: platform,
    onAuthFailure,
    ...(platform === 'mobile'
      ? {
          getAccessToken: () => tokens.access,
          setAccessToken: (token) => {
            tokens.access = token ?? '';
          },
          getRefreshToken: () => tokens.refresh,
          setRefreshToken: (token) => {
            tokens.refresh = token ?? '';
          },
        }
      : {}),
  });
  return { ...client, log, running, tokens, onAuthFailure };
};

const changed = () => json({ accessToken: 'access-2', refreshToken: 'refresh-2', expiresIn: 900 });

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe.each(['web', 'mobile'] as const)('api.changePassword on %s', (platform) => {
  it('sends a wrong password once and does not refresh', async () => {
    const t = await setup(platform, { change: wrong });
    await expect(t.api.changePassword(input)).rejects.toMatchObject({
      status: 422,
      code: 'WRONG_CURRENT_PASSWORD',
    });
    expect(t.log).toEqual([CHANGE]);
  });

  it('lets a call that needs a session wait for the change, then use the new session', async () => {
    const t = await setup(platform, {
      change: changed,
      count: (call) => (call === 1 ? signIn() : json({ count: 3 })),
    });
    const change = t.api.changePassword(input);
    await expect(t.api.notifications.unreadCount()).resolves.toEqual({ count: 3 });
    await change;
    expect([...t.log].sort()).toEqual([CHANGE, COUNT, COUNT]);
  });

  it('lets that call refresh for itself when the password was wrong', async () => {
    const t = await setup(platform, {
      change: wrong,
      count: (call) => (call === 1 ? signIn() : json({ count: 3 })),
    });
    const change = t.api.changePassword(input).catch((error: unknown) => error);
    await expect(t.api.notifications.unreadCount()).resolves.toEqual({ count: 3 });
    await change;
    expect([...t.log].sort()).toEqual([CHANGE, REFRESH, COUNT, COUNT]);
    expect(t.running.most).toBe(1);
  });

  it('waits for a refresh that is already running', async () => {
    const t = await setup(platform, { change: changed });
    await Promise.all([t.ensureFreshSession(), t.api.changePassword(input)]);
    expect(t.log).toEqual([REFRESH, CHANGE]);
    expect(t.running.most).toBe(1);
  });

  it('refreshes once and asks again when the access token had ended', async () => {
    const t = await setup(platform, { change: (call) => (call === 1 ? signIn() : changed()) });
    await t.api.changePassword(input);
    expect(t.log).toEqual([CHANGE, REFRESH, CHANGE]);
  });

  it('stops at sign-in when the session has ended', async () => {
    const t = await setup(platform, { change: signIn, refresh: signIn });
    await expect(t.api.changePassword(input)).rejects.toMatchObject({ status: 401 });
    expect(t.log).toEqual([CHANGE, REFRESH]);
    expect(t.onAuthFailure).toHaveBeenCalledTimes(1);
  });
});

describe('api.changePassword', () => {
  it.each(['web', 'mobile'] as const)(
    'on %s ends after 20 seconds without an answer, and a waiting call goes on',
    async (platform) => {
      const { limit } = passwordLimit();
      const t = await setup(platform, { change: changed });
      const answer = fetch;
      const signals: (AbortSignal | null | undefined)[] = [];
      vi.stubGlobal('fetch', (url: string, init?: RequestInit) => {
        if (url !== CHANGE) return answer(url, init);
        signals.push(init?.signal);
        return new Promise((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => reject(init.signal?.reason as Error));
        });
      });
      const change = t.api.changePassword(input);
      const refresh = t.ensureFreshSession();
      await vi.waitFor(() => expect(signals).toHaveLength(1));
      expect(t.log).toEqual([]);
      limit.abort(new DOMException('timed out', 'TimeoutError'));
      await expect(change).rejects.toMatchObject({ name: 'TimeoutError' });
      await expect(refresh).resolves.toBe(true);
      expect(t.log).toEqual([REFRESH]);
    },
  );

  it.each([
    ['before the change', hint(nowSec() - 5), [REFRESH]],
    ['after a refused change', hint(nowSec() + 900), [CHANGE, REFRESH]],
  ])('ends at the same limit while a refresh %s has no answer', async (_label, cookie, sent) => {
    const { limit, timeout } = passwordLimit();
    const t = await setup('web', { change: signIn }, cookie);
    const answer = fetch;
    const log: string[] = [];
    let refreshSignal: AbortSignal | null | undefined;
    let answerRefresh: (response: Response) => void = () => undefined;
    vi.stubGlobal('fetch', (url: string, init?: RequestInit) => {
      log.push(url);
      if (url !== REFRESH) return answer(url, init);
      refreshSignal = init?.signal;
      return new Promise<Response>((resolve) => {
        answerRefresh = resolve;
      });
    });
    const change = t.api.changePassword(input);
    const refresh = t.ensureFreshSession();
    await vi.waitFor(() => expect(log).toEqual(sent));
    limit.abort(new DOMException('timed out', 'TimeoutError'));
    await expect(change).rejects.toMatchObject({ name: 'TimeoutError' });
    expect(refreshSignal?.aborted).toBe(false);
    answerRefresh(json({}));
    await expect(refresh).resolves.toBe(true);
    await pause(20);
    expect(log).toEqual(sent);
    expect(t.onAuthFailure).not.toHaveBeenCalled();
    expect(timeout.mock.calls.filter(([ms]) => ms === PASSWORD_LIMIT_MS)).toHaveLength(1);
  });

  it('on web refreshes first when the hint says the access token has expired', async () => {
    const t = await setup('web', { change: changed }, hint(nowSec() - 5));
    await t.api.changePassword(input);
    expect(t.log).toEqual([REFRESH, CHANGE]);
  });

  it('on native keeps the new tokens', async () => {
    const t = await setup('mobile', { change: changed });
    await t.api.changePassword(input);
    expect(t.tokens).toEqual({ access: 'access-2', refresh: 'refresh-2' });
  });
});
