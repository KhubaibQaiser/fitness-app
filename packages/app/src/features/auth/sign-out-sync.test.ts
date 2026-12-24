import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, SESSION_HINT_COOKIE } from '@gymos/contracts';

/** ADR-0029 Z5: sign-out reaches every tab, and clears the account but not the device's brand. */

const values = new Map<string, string>();
vi.mock('@gymos/platform', () => ({
  isWeb: true,
  storage: {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => void values.set(key, value),
    removeItem: (key: string) => void values.delete(key),
    keys: () => [...values.keys()],
  },
}));
// Only the brand's storage key is read from the brand hook; its theme code is not under test.
vi.mock('@gymos/ui', () => ({}));

/** A fake BroadcastChannel: a post reaches every other channel of the same name, never its sender. */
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

/** A tab is a fresh load of the module: its own channel. */
const loadTab = async () => {
  vi.resetModules();
  return import('./sign-out-channel');
};

beforeEach(() => {
  values.clear();
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('sign-out across tabs', () => {
  it('a sign-out in one tab reaches the other tab, not itself', async () => {
    fakeBroadcastChannel();
    const tabA = await loadTab();
    const tabB = await loadTab();
    const onA = vi.fn();
    const onB = vi.fn();
    tabA.onSignOutElsewhere(onA);
    const stopB = tabB.onSignOutElsewhere(onB);

    tabA.broadcastSignOut();
    expect(onB).toHaveBeenCalledOnce();
    expect(onA).not.toHaveBeenCalled();

    stopB();
    tabA.broadcastSignOut();
    expect(onB).toHaveBeenCalledOnce();
  });

  it('ignores other messages on the channel', async () => {
    fakeBroadcastChannel();
    const tabA = await loadTab();
    const tabB = await loadTab();
    const onB = vi.fn();
    tabB.onSignOutElsewhere(onB);
    new BroadcastChannel(tabA.AUTH_CHANNEL).postMessage('login');
    expect(onB).not.toHaveBeenCalled();
  });

  it('does nothing where there is no BroadcastChannel', async () => {
    vi.stubGlobal('BroadcastChannel', undefined);
    const tab = await loadTab();
    const stop = tab.onSignOutElsewhere(vi.fn());
    const stopEnded = tab.onSessionEndedElsewhere(vi.fn());
    expect(() => {
      tab.broadcastSignOut();
      tab.broadcastSessionEnded();
      stop();
      stopEnded();
    }).not.toThrow();
  });

  it('a session-ended post reaches the other tab, not itself, and logout does not', async () => {
    fakeBroadcastChannel();
    const tabA = await loadTab();
    const tabB = await loadTab();
    const endedA = vi.fn();
    const endedB = vi.fn();
    const signedOutB = vi.fn();
    tabA.onSessionEndedElsewhere(endedA);
    tabB.onSessionEndedElsewhere(endedB);
    tabB.onSignOutElsewhere(signedOutB);

    tabA.broadcastSessionEnded();
    expect(endedB).toHaveBeenCalledOnce();
    expect(endedA).not.toHaveBeenCalled();
    expect(signedOutB).not.toHaveBeenCalled();

    tabA.broadcastSignOut();
    expect(signedOutB).toHaveBeenCalledOnce();
    expect(endedB).toHaveBeenCalledOnce();
  });
});

describe('what a sign-out clears on this device', () => {
  const run = async (action: () => Promise<void>) => {
    vi.resetModules();
    const { signOut } = await import('./sign-out');
    const { deviceSignOutDeps } = await import('./sign-out-deps');
    const { accountKey } = await import('../shell/account-storage');
    const { LAST_BRAND_KEY } = await import('../../provider/use-tenant-brand');
    values.set(LAST_BRAND_KEY, '#16A34A');
    values.set(accountKey('gymos.palette.recentClients', 'u1'), '["c1"]');
    const navigate = vi.fn();
    expect(await signOut(action, false, deviceSignOutDeps(navigate))).toBeNull();
    return { navigate, LAST_BRAND_KEY, accountKey };
  };

  it('keeps the stored tenant brand and forgets the account', async () => {
    const doc = { cookie: `${SESSION_HINT_COOKIE}=1.${Math.floor(Date.now() / 1000) + 3600}` };
    vi.stubGlobal('document', doc);
    const { navigate, LAST_BRAND_KEY, accountKey } = await run(() => Promise.resolve());

    expect(values.get(LAST_BRAND_KEY)).toBe('#16A34A');
    expect(values.has(accountKey('gymos.palette.recentClients', 'u1'))).toBe(false);
    expect(navigate).toHaveBeenCalledWith('/login', undefined);
  });

  it('with the logout call failing, marks the browser signed out, keeps the brand and goes to /login', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const doc = { cookie: `${SESSION_HINT_COOKIE}=1.${Math.floor(Date.now() / 1000) + 3600}` };
    vi.stubGlobal('document', doc);
    const { navigate, LAST_BRAND_KEY } = await run(() =>
      Promise.reject(new ApiError(503, 'UNAVAILABLE', 'Down')),
    );

    expect(doc.cookie).toMatch(new RegExp(`^${SESSION_HINT_COOKIE}=signed-out; Path=/;`));
    expect(values.get(LAST_BRAND_KEY)).toBe('#16A34A');
    expect(navigate).toHaveBeenCalledWith('/login', 'sign-out-unconfirmed');
  });
});
