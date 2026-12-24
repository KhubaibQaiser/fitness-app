// @vitest-environment jsdom
import { act, StrictMode, useEffect, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

vi.mock('react-native', () => vi.importActual('react-native-web'));
vi.mock('react-native-svg', () => vi.importActual('@tamagui/react-native-svg'));

const { TamaguiProvider } = await import('tamagui');
const { config } = await import('@gymos/ui/tamagui-config');
const { dismissToasts, ToastHost } = await import('@gymos/ui');
const { GlassDeckSurface } = await import('@gymos/platform');
const { useLoginNotice } = await import('../../../packages/app/src/features/auth/use-login-notice');
const { AUTH_SESSION_ENDED } = await import('../../../packages/app/src/features/auth/auth-copy');
const { isSignOutUnconfirmed, noteUnconfirmedSignOut } =
  await import('../../../packages/app/src/features/auth/sign-out-notice');

let root: Root | undefined;

const SignIn = () => {
  const [isDrawn, setIsDrawn] = useState(false);
  useEffect(() => setIsDrawn(true), []);
  const { isUnconfirmed } = useLoginNotice(isDrawn);
  return <output>{isUnconfirmed ? 'unconfirmed' : 'plain'}</output>;
};

const load = async (address: string) => {
  window.history.replaceState(null, '', address);
  const host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
  await act(async () => {
    root?.render(
      <StrictMode>
        <TamaguiProvider config={config} defaultTheme="light">
          <SignIn />
          <ToastHost surface={GlassDeckSurface} />
        </TamaguiProvider>
      </StrictMode>,
    );
    await Promise.resolve();
  });
};
const toasts = () =>
  [...document.querySelectorAll('[data-testid="gymos-toast"]')].map((card) => card.textContent);
const screen = () => document.querySelector('output')?.textContent;
const address = () => window.location.pathname + window.location.search;

beforeAll(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  Element.prototype.animate = () => ({ finished: Promise.resolve() }) as unknown as Animation;
});

afterEach(() => {
  act(() => {
    dismissToasts();
    root?.unmount();
  });
  document.body.innerHTML = '';
});

describe('the sign-in page after a full page load', () => {
  it('says once that the session ended, and leaves the plain address', async () => {
    await load('/login?notice=session-ended');
    expect(toasts()).toEqual([AUTH_SESSION_ENDED]);
    expect(screen()).toBe('plain');
    expect(address()).toBe('/login');
  });

  it('hands the unconfirmed sign-out to the sign-in screen, and leaves the plain address', async () => {
    await load('/login?notice=sign-out-unconfirmed');
    expect(screen()).toBe('unconfirmed');
    expect(toasts()).toEqual([]);
    expect(address()).toBe('/login');
  });

  it('says nothing after a plain sign-out', async () => {
    await load('/login');
    expect(toasts()).toEqual([]);
    expect(screen()).toBe('plain');
  });

  it('still takes the notice kept in memory, once, where there is no page load', async () => {
    noteUnconfirmedSignOut();
    await load('/login');
    expect(screen()).toBe('unconfirmed');
    expect(isSignOutUnconfirmed()).toBe(false);
  });
});
