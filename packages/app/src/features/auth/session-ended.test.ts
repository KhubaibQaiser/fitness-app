import { QueryClient } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AUTH_SESSION_ENDED } from './auth-copy';
import type { SessionEndedDeps } from './session-ended';

/**
 * ADR-0030 Decision 2: a failed refresh signs the web coach out, and the other tabs follow the
 * broadcast without posting it again.
 */

const { toast } = vi.hoisted(() => {
  const show = Object.assign(vi.fn(), { warning: vi.fn() });
  return { toast: show };
});
vi.mock('@gymos/ui', () => ({ toast }));

const storageValues = vi.hoisted(() => new Map<string, string>());
vi.mock('@gymos/platform', () => ({
  isWeb: true,
  storage: {
    getItem: (key: string) => storageValues.get(key) ?? null,
    setItem: (key: string, value: string) => void storageValues.set(key, value),
    removeItem: (key: string) => void storageValues.delete(key),
    keys: () => [...storageValues.keys()],
  },
}));

type Doc = {
  cookie: string;
  visibilityState: 'visible';
  addEventListener: ReturnType<typeof vi.fn>;
};

let doc: Doc;
let here: { pathname: string; protocol: string };

const nowSec = () => Math.floor(Date.now() / 1000);
const liveCookie = () => `gymos_hint=${nowSec() + 900}.${nowSec() + 86_400}`;

const json = (body: unknown, status: number): Response =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });

/** A post reaches every other channel of the same name, never its sender. */
const fakeBroadcastChannel = () => {
  const open = new Set<FakeChannel>();
  class FakeChannel {
    private readonly listeners = new Set<(event: MessageEvent) => void>();
    constructor(readonly name: string) {
      open.add(this);
    }
    postMessage(data: unknown) {
      for (const other of open)
        if (other !== this && other.name === this.name)
          for (const listener of other.listeners) listener({ data } as MessageEvent);
    }
    addEventListener(_type: 'message', listener: (event: MessageEvent) => void) {
      this.listeners.add(listener);
    }
    removeEventListener(_type: 'message', listener: (event: MessageEvent) => void) {
      this.listeners.delete(listener);
    }
    close() {
      open.delete(this);
    }
  }
  vi.stubGlobal('BroadcastChannel', FakeChannel);
};

const load = async () => {
  vi.resetModules();
  const session = await import('./session-ended');
  const channel = await import('./sign-out-channel');
  const presence = await import('../shell/session-presence');
  const contracts = await import('@gymos/contracts');
  return { session, channel, presence, contracts };
};

const steps = (over: Partial<SessionEndedDeps> = {}): SessionEndedDeps => ({
  hintLive: true,
  markSignedOut: vi.fn(),
  clearPresence: vi.fn(),
  broadcast: vi.fn(),
  toast: vi.fn(),
  pathname: '/clients',
  replace: vi.fn(),
  ...over,
});

beforeEach(() => {
  toast.mockClear();
  toast.warning.mockClear();
  storageValues.clear();
  doc = { cookie: '', visibilityState: 'visible', addEventListener: vi.fn() };
  here = { pathname: '/clients', protocol: 'http:' };
  vi.stubGlobal('document', doc);
  vi.stubGlobal('location', here);
  vi.stubGlobal('navigator', {});
  fakeBroadcastChannel();
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('sessionEnded', () => {
  it('marks, clears, tells the other tabs and leaves with the message, in order, when the hint is live', async () => {
    const { sessionEnded } = await import('./session-ended');
    const order: string[] = [];
    sessionEnded({
      hintLive: true,
      markSignedOut: () => order.push('mark'),
      clearPresence: () => order.push('presence'),
      broadcast: () => order.push('broadcast'),
      toast: (message) => order.push(`toast:${message}`),
      pathname: '/clients',
      replace: (href, notice) => order.push(`replace:${href}:${notice}`),
    });
    expect(order).toEqual(['mark', 'presence', 'broadcast', 'replace:/login:session-ended']);
  });

  it('does not write the hint when it is not a live session', async () => {
    const { sessionEnded } = await import('./session-ended');
    const deps = steps({ hintLive: false });
    sessionEnded(deps);
    expect(deps.markSignedOut).not.toHaveBeenCalled();
    expect(deps.clearPresence).toHaveBeenCalledOnce();
    expect(deps.replace).toHaveBeenCalledWith('/login', 'session-ended');
  });

  it.each(['/login', '/signup', '/forgot-password'])(
    'does not replace when the path is %s',
    async (pathname) => {
      const { sessionEnded } = await import('./session-ended');
      const deps = steps({ pathname });
      sessionEnded(deps);
      expect(deps.replace).not.toHaveBeenCalled();
      expect(deps.toast).toHaveBeenCalledWith(AUTH_SESSION_ENDED);
    },
  );
});

describe('a failed refresh', () => {
  const wire = async () => {
    const hint = liveCookie();
    doc.cookie = hint;
    const tabA = await load();
    const tabB = await load();
    const replaceA = vi.fn();
    const replaceHeardByA = vi.fn();
    const replaceB = vi.fn();
    tabA.session.registerSessionEndedReplace(replaceA);
    tabA.contracts.configureApiClient({
      baseUrl: '',
      clientPlatform: 'web',
      onAuthFailure: tabA.session.onWebAuthFailure,
    });
    tabA.channel.onSessionEndedElsewhere(() => {
      tabA.session.sessionEndedElsewhere(replaceHeardByA);
    });
    tabB.channel.onSessionEndedElsewhere(() => {
      tabB.session.sessionEndedElsewhere(replaceB);
    });
    const queries = new QueryClient();
    queries.setQueryData(['me'], { userId: 'coach-a' });
    // The same subscription AppProviders registers: presence off clears the cache.
    tabA.presence.subscribeSessionPresence(() => {
      if (!tabA.presence.getSessionPresence()) queries.clear();
    });
    return { hint, tabA, tabB, replaceA, replaceHeardByA, replaceB, queries };
  };

  it.each([401, 403] as const)(
    'a refresh %s writes signed-out, clears the cache, and both tabs leave with the message',
    async (status) => {
      const { tabA, replaceA, replaceHeardByA, replaceB, queries } = await wire();
      globalThis.fetch = vi.fn((url: string | URL) =>
        Promise.resolve(
          String(url).endsWith('/v1/auth/refresh')
            ? json({ code: 'AUTH_REQUIRED', title: 'Session expired' }, status)
            : json({ code: 'AUTH_REQUIRED', title: 'Sign in' }, 401),
        ),
      ) as unknown as typeof fetch;

      await expect(tabA.contracts.api.me.get()).rejects.toMatchObject({ status: 401 });

      expect(doc.cookie).toMatch(/^gymos_hint=signed-out; Path=\/;/);
      expect(tabA.presence.getSessionPresence()).toBe(false);
      expect(queries.getQueryData(['me'])).toBeUndefined();
      expect(replaceA).toHaveBeenCalledOnce();
      expect(replaceA).toHaveBeenCalledWith('/login', 'session-ended');
      // The sender does not hear its own post, and the other tab does not post again.
      expect(replaceHeardByA).not.toHaveBeenCalled();
      expect(replaceB).toHaveBeenCalledOnce();
      expect(replaceB).toHaveBeenCalledWith('/login', 'session-ended');
      expect(toast.warning).not.toHaveBeenCalled();
    },
  );

  it('a tab already on sign in shows the message there and does not load again', async () => {
    const { session } = await load();
    here.pathname = '/login';
    const replace = vi.fn();
    session.sessionEndedElsewhere(replace);
    expect(replace).not.toHaveBeenCalled();
    expect(toast.warning).toHaveBeenCalledExactlyOnceWith(AUTH_SESSION_ENDED, undefined, 8_000);
  });

  it('a refresh that fails after a deliberate sign-out says nothing and leaves the page to it', async () => {
    const { tabA, replaceA, replaceB } = await wire();
    tabA.presence.setSessionPresence(false);
    doc.cookie = '';
    globalThis.fetch = vi.fn(() =>
      Promise.resolve(json({ code: 'AUTH_REQUIRED', title: 'Sign in' }, 401)),
    );

    await expect(tabA.contracts.api.me.get()).rejects.toMatchObject({ status: 401 });

    expect(replaceA).not.toHaveBeenCalled();
    expect(replaceB).not.toHaveBeenCalled();
    expect(toast.warning).not.toHaveBeenCalled();
  });

  it('a double REFRESH_RACE stays signed in', async () => {
    const { hint, tabA, replaceA } = await wire();
    globalThis.fetch = vi.fn((url: string | URL) =>
      Promise.resolve(
        String(url).endsWith('/v1/auth/refresh')
          ? json({ code: 'REFRESH_RACE', title: 'Retry' }, 401)
          : json({ code: 'AUTH_REQUIRED', title: 'Sign in' }, 401),
      ),
    ) as unknown as typeof fetch;

    await expect(tabA.contracts.api.me.get()).rejects.toMatchObject({ status: 401 });

    expect(doc.cookie).toBe(hint);
    expect(tabA.presence.getSessionPresence()).toBe(true);
    expect(replaceA).not.toHaveBeenCalled();
    expect(toast.warning).not.toHaveBeenCalled();
  });

  it('a 401 after a successful refresh does not navigate', async () => {
    const { hint, tabA, replaceA } = await wire();
    globalThis.fetch = vi.fn((url: string | URL) =>
      Promise.resolve(
        String(url).endsWith('/v1/auth/refresh')
          ? json({}, 200)
          : json({ code: 'AUTH_REQUIRED', title: 'Sign in' }, 401),
      ),
    ) as unknown as typeof fetch;

    await expect(tabA.contracts.api.me.get()).rejects.toMatchObject({ status: 401 });

    expect(doc.cookie).toBe(hint);
    expect(tabA.presence.getSessionPresence()).toBe(true);
    expect(replaceA).not.toHaveBeenCalled();
    expect(toast.warning).not.toHaveBeenCalled();
  });

  it('a logout broadcast does not show the session sentence', async () => {
    const tabA = await load();
    const tabB = await load();
    const ended = vi.fn();
    tabB.channel.onSessionEndedElsewhere(ended);
    tabA.channel.broadcastSignOut();
    expect(ended).not.toHaveBeenCalled();
    expect(toast.warning).not.toHaveBeenCalled();
  });
});

describe('what a session end leaves in the browser', () => {
  const left = () => {
    storageValues.set('gymos.clients.counts.v1', '{}');
    storageValues.set('gymos.palette.recentClients:https://api.test:coach-a', '[]');
    storageValues.set('gymos.rememberedEmail', 'coach@example.com');
  };

  it('a failed refresh leaves the remembered email only', async () => {
    const { session } = await load();
    left();
    session.onWebAuthFailure();
    expect([...storageValues.keys()]).toEqual(['gymos.rememberedEmail']);
  });

  it('an end in another tab leaves the remembered email only', async () => {
    const { session } = await load();
    left();
    session.sessionEndedElsewhere(vi.fn());
    expect([...storageValues.keys()]).toEqual(['gymos.rememberedEmail']);
  });
});
