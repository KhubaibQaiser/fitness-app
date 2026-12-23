import { beforeEach, describe, expect, it, vi } from 'vitest';
import type * as Contracts from '@gymos/contracts';
import { render, resetRuntime } from '../../glass-deck/fake-react-test-runtime';
import type * as Flow from './auth-flow';
import type { AuthFlowDeps } from './auth-flow';
import { AUTH_TROUBLE } from './auth-outcomes';

const mocks = vi.hoisted(() => ({
  login: vi.fn(),
  /** What the screen's submit runs; the real flow unless a test replaces it. */
  submit: null as ((d: AuthFlowDeps) => Promise<void>) | null,
}));

// The fake runtime has no `useSyncExternalStore`: a store's current value is all one render needs here.
vi.mock('react', async () => ({
  ...(await import('../../glass-deck/fake-react-test-runtime')).fakeReact,
  useSyncExternalStore: (_subscribe: unknown, get: () => unknown) => get(),
  useTransition: () => [false, (run: () => void) => run()],
}));
vi.mock('react-native', () => ({ AccessibilityInfo: { announceForAccessibility: vi.fn() } }));
vi.mock('@tanstack/react-query', () => ({ useQueryClient: () => ({ setQueryData: vi.fn() }) }));
vi.mock('@gymos/contracts', async (original) => ({
  ...(await original<typeof Contracts>()),
  api: { login: mocks.login },
}));
vi.mock('@gymos/platform', () => ({
  isWeb: true,
  useSafeAreaInsets: () => ({ top: 0, bottom: 0 }),
}));
vi.mock('@gymos/ui', () => ({ GD_MS: { card: 0 }, gdFontFace: () => ({}) }));
vi.mock('../../api', () => ({ qk: { me: ['me'] } }));
vi.mock('../shell/session-presence', () => ({ setSessionPresence: vi.fn() }));
vi.mock('../shell/use-after-session-change', () => ({ useAfterSessionChange: () => vi.fn() }));
vi.mock('./auth-motion', () => ({ authDeal: vi.fn(), authFormArrive: vi.fn() }));
vi.mock('./auth-platform', () => ({ authPointerFine: () => false, authHandsOff: () => false }));
vi.mock('./use-auth-look', () => ({
  useAuthLook: () => ({ reduced: true, breakpoint: 'phone', height: 844 }),
}));
vi.mock('./use-auth-load', () => ({ useAuthLoad: () => ({ phase: 'form', leaving: false }) }));
vi.mock('./use-auth-fit', () => ({
  useAuthFit: () => ({ form: { current: null }, brand: { current: null } }),
}));
vi.mock('./use-auth-form-element', () => ({ useAuthFormElement: vi.fn() }));
vi.mock('./use-auth-handoff', () => ({ useAuthHandoff: () => ({ callOff: vi.fn() }) }));
vi.mock('./auth-flow', async (original) => {
  const real = await original<typeof Flow>();
  return {
    ...real,
    authSubmit: (d: AuthFlowDeps) => (mocks.submit ?? real.authSubmit)(d),
  };
});

const { useAuthScreen } = await import('./use-auth-screen');
const screen = () => render(() => useAuthScreen('signin', vi.fn()));
const settle = () => new Promise((done) => setTimeout(done, 0));

beforeEach(() => {
  resetRuntime();
  mocks.login.mockReset();
  mocks.submit = null;
});

describe('the auth screen (#562)', () => {
  it('a press sends what was typed, though no render ran after the keystrokes', async () => {
    mocks.login.mockReturnValue(new Promise(() => undefined));
    const a = screen();
    // The press comes from the same render that took the keystrokes: its own copy of the state is empty.
    a.field('email').onChangeText('coach@example.com');
    a.field('password').onChangeText('correct-horse');
    a.submit();
    await settle();
    expect(mocks.login).toHaveBeenCalledWith('coach@example.com', 'correct-horse');
  });

  it('a fault of the app in a submit is logged and shown as the trouble notice, never left waiting', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const cause = new Error('auth: a details answer with no details kept');
    mocks.submit = (d) => {
      d.dispatch({ type: 'submit' });
      return Promise.reject(cause);
    };
    const a = screen();
    a.field('email').onChangeText('coach@example.com');
    a.field('password').onChangeText('correct-horse');
    a.submit();
    await settle();
    expect(error).toHaveBeenCalledWith('[auth.signin] failed in the app', {
      operation: 'auth.signin',
      cause,
    });
    const after = screen();
    expect(after.state.phase).toBe('idle');
    expect(after.state.notice?.text).toBe(AUTH_TROUBLE);
    error.mockRestore();
  });
});
