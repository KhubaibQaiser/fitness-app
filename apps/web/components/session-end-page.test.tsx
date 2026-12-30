// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AUTH_CHANNEL } from '../../../packages/app/src/features/auth/sign-out-channel';
import { useRouteTestModel } from './use-route-test-model';

vi.mock('react-native', () => vi.importActual('react-native-web'));
vi.mock('react-native-svg', () => vi.importActual('@tamagui/react-native-svg'));
vi.mock('solito/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
  usePathname: () => '/clients/c1/check-in',
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock('../../../packages/app/src/features/check-in/use-check-in-done', () => ({
  useCheckInDone: () => ({ done: vi.fn(), cancel: vi.fn() }),
}));
vi.mock('../../../packages/app/src/api', () => {
  const answered = () => ({ isPending: false, isError: false, isSuccess: true, data: undefined });
  const idle = () => ({ mutateAsync: vi.fn() });
  return {
    qk: {},
    useApplyAdjustment: idle,
    useCheckIn: answered,
    useClientCheckIns: answered,
    useClientDetail: answered,
    useCompleteCheckIn: idle,
    useDueCheckIns: answered,
    useMe: answered,
    usePublicConfig: answered,
    useUpdateCheckIn: idle,
    useVitals: answered,
  };
});

const { useCheckInScreen } =
  await import('../../../packages/app/src/features/check-in-deck/use-check-in-screen');
const { useSignOutSync } =
  await import('../../../packages/app/src/features/auth/use-sign-out-sync');
const { hasSignedOutHere, setSessionPresence } =
  await import('../../../packages/app/src/features/shell/session-presence');

let root: Root | undefined;
let form: ReturnType<typeof useCheckInScreen>['form'];
const captureForm = (next: typeof form) => {
  form = next;
};
const here = { pathname: '/clients', search: '', replace: vi.fn(), reload: vi.fn() };

const CheckIn = () => {
  const { form } = useCheckInScreen({ clientId: 'c1', checkInId: null });
  useRouteTestModel(form, captureForm);
  return null;
};
const Session = () => {
  useSignOutSync();
  return null;
};
const draw = (screen: React.ReactNode) => {
  root = createRoot(document.createElement('div'));
  act(() =>
    root?.render(<QueryClientProvider client={new QueryClient()}>{screen}</QueryClientProvider>),
  );
};
const isAsked = () => !window.dispatchEvent(new Event('beforeunload', { cancelable: true }));

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  setSessionPresence(true);
  Object.assign(here, { pathname: '/clients', replace: vi.fn(), reload: vi.fn() });
});

afterEach(() => {
  act(() => root?.unmount());
  vi.unstubAllGlobals();
});

describe('the unsaved-input question of the check-in', () => {
  it('is asked while the session is on, and not once it has ended', () => {
    draw(<CheckIn />);
    expect(isAsked()).toBe(false);
    act(() => form.edit('weight', '78'));
    expect(isAsked()).toBe(true);
    setSessionPresence(false);
    expect(isAsked()).toBe(false);
  });
});

describe('a page of the app and its session', () => {
  const show = (persisted: boolean) =>
    act(() => {
      window.dispatchEvent(Object.assign(new Event('pageshow'), { persisted }));
    });
  const signOutElsewhere = async () => {
    const otherTab = new BroadcastChannel(AUTH_CHANNEL);
    await act(async () => {
      otherTab.postMessage('logout');
      await vi.waitFor(() => expect(hasSignedOutHere()).toBe(true));
    });
    otherTab.close();
  };
  beforeEach(() => vi.stubGlobal('location', here));

  it('loads afresh when the browser restores it, and only then', () => {
    draw(<Session />);
    show(false);
    expect(here.reload).not.toHaveBeenCalled();
    show(true);
    expect(here.reload).toHaveBeenCalledOnce();
  });

  it('asks nothing about unsaved input when it loads afresh', () => {
    draw(
      <>
        <Session />
        <CheckIn />
      </>,
    );
    act(() => form.edit('weight', '78'));
    let wasAsked: boolean | null = null;
    here.reload.mockImplementation(() => {
      wasAsked = isAsked();
    });
    show(true);
    expect(wasAsked).toBe(false);
  });

  it('leaves the sign-in page as it is when the browser restores it', () => {
    here.pathname = '/login';
    draw(<Session />);
    show(true);
    expect(here.reload).not.toHaveBeenCalled();
  });

  it.each([
    ['has ended', '', ['gymos.rememberedEmail']],
    [
      'is live',
      `gymos_hint=1.${Math.floor(Date.now() / 1000) + 3600}`,
      ['gymos.clients.counts.v1', 'gymos.palette.recentClients:h:u', 'gymos.rememberedEmail'],
    ],
  ])('a page load when the session %s leaves the right things kept', (_when, hint, kept) => {
    localStorage.clear();
    document.cookie = `${hint === '' ? 'gymos_hint=' : hint}; path=/`;
    for (const key of [
      'gymos.clients.counts.v1',
      'gymos.palette.recentClients:h:u',
      'gymos.rememberedEmail',
    ])
      localStorage.setItem(key, '1');
    draw(<Session />);
    expect(Object.keys(localStorage).sort()).toEqual(kept);
    localStorage.clear();
    document.cookie = 'gymos_hint=; max-age=0; path=/';
  });

  it('a restored page of a live session loads afresh and keeps what it had', () => {
    localStorage.clear();
    document.cookie = `gymos_hint=1.${Math.floor(Date.now() / 1000) + 3600}; path=/`;
    localStorage.setItem('gymos.clients.counts.v1', '1');
    localStorage.setItem('gymos.palette.recentClients:h:u', '1');
    draw(<Session />);
    show(true);
    expect(here.reload).toHaveBeenCalledOnce();
    expect(localStorage).toHaveLength(2);
    localStorage.clear();
    document.cookie = 'gymos_hint=; max-age=0; path=/';
  });

  it('goes to sign in when another tab signs out', async () => {
    draw(<Session />);
    await signOutElsewhere();
    expect(here.replace).toHaveBeenCalledWith('/login');
  });

  it('does not load sign in again when it is already there', async () => {
    here.pathname = '/login';
    draw(<Session />);
    await signOutElsewhere();
    expect(here.replace).not.toHaveBeenCalled();
  });
});
