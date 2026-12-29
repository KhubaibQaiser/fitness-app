// @vitest-environment jsdom
import { onlineManager } from '@tanstack/react-query';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useRouteTestModel } from './use-route-test-model';

vi.hoisted(() => {
  vi.stubGlobal('matchMedia', () => ({
    matches: false,
    addListener: () => undefined,
    removeListener: () => undefined,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
});
vi.mock('react-native', () => vi.importActual('react-native-web'));
vi.mock('react-native-svg', () => vi.importActual('@tamagui/react-native-svg'));
vi.mock('../../../packages/app/src/features/auth/use-sign-out-sync', () => ({
  useSignOutSync: () => undefined,
}));

const { TamaguiProvider } = await import('tamagui');
const { config } = await import('@gymos/ui/tamagui-config');
const { api, ApiError, SESSION_HINT_COOKIE } = await import('@gymos/contracts');
const { GlassDeckSurface } = await import('@gymos/platform');
const { ToastHost } = await import('@gymos/ui');
const { useMarkNotices } = await import('../../../packages/app/src/api');
const { AppProviders } = await import('../../../packages/app/src/provider');
const { INBOX_MARK_FAILED } = await import('../../../packages/app/src/features/inbox/inbox-copy');
const { setSessionPresence } =
  await import('../../../packages/app/src/features/shell/session-presence');
const { createKeptValues } = await import('../../../packages/app/src/features/shell/kept-values');

let root: Root;
let host: HTMLElement;
let mark: ((ids: 'all' | { id: string }) => void) | undefined;
const captureMark = (next: typeof mark) => {
  mark = next;
};
const Inbox = () => {
  useRouteTestModel(useMarkNotices(INBOX_MARK_FAILED).mutate, captureMark);
  return null;
};
const sent = vi.spyOn(api.notifications, 'markRead');
const toasts = () =>
  [...document.querySelectorAll('[data-testid="gymos-toast"]')].map((card) => card.textContent);
const pass = (ms: number) =>
  act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
const send = async () => {
  act(() => mark?.({ id: 'n1' }));
  await pass(500);
};

beforeEach(() => {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true);
  Reflect.set(Element.prototype, 'animate', () => ({
    finished: Promise.resolve(),
    cancel: () => undefined,
  }));
  vi.useFakeTimers();
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
  act(() =>
    root.render(
      <TamaguiProvider config={config} defaultTheme="light">
        <AppProviders openPlace={() => undefined}>
          <Inbox />
          <ToastHost surface={GlassDeckSurface} />
        </AppProviders>
      </TamaguiProvider>,
    ),
  );
});
afterEach(async () => {
  act(() => setSessionPresence(false));
  await pass(1000);
  act(() => root.unmount());
  host.remove();
  onlineManager.setOnline(true);
  vi.useRealTimers();
});

describe('a real save that fails inside the real app providers (ADR-0032)', () => {
  it('is said in a toast that stays, and leaves when the coach signs out', async () => {
    sent.mockRejectedValue(new ApiError(500, 'INTERNAL', 'x'));
    await send();
    await pass(60_000);
    expect(toasts()).toHaveLength(1);
    expect(toasts()[0]).toContain('Could not mark as read.');
    act(() => setSessionPresence(false));
    await pass(1000);
    expect(toasts()).toEqual([]);
  });

  it('is said at once without a connection, instead of waiting for one', async () => {
    onlineManager.setOnline(false);
    sent.mockRejectedValue(new TypeError('Failed to fetch'));
    await send();
    expect(toasts()[0]).toContain('Could not mark as read.');
  });
});

describe('what the coach typed, inside the real app providers', () => {
  const setHint = (value: string) => {
    document.cookie = `${SESSION_HINT_COOKIE}=${value}; path=/`;
  };
  afterEach(() => setHint('; max-age=0'));

  it('is forgotten when the session ends, and never reaches the device', () => {
    const goals = createKeptValues<{ target: string }>();
    const sara = { coachId: 'coach-1', place: '/clients/1/goal/new' };
    const stored = vi.spyOn(Storage.prototype, 'setItem');
    setHint(`1.${Math.floor(Date.now() / 1000) + 3600}`);
    act(() => setSessionPresence(true));
    goals.keep(sara, { target: '80' });
    expect(goals.read(sara)).toEqual({ target: '80' });
    expect(stored).not.toHaveBeenCalled();
    act(() => setSessionPresence(false));
    act(() => setSessionPresence(true));
    expect(goals.read(sara)).toBeUndefined();
  });
});
