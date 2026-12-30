import { beforeEach, describe, expect, it, vi } from 'vitest';
import type * as Contracts from '@gymos/contracts';
import { render, resetRuntime } from '../../glass-deck/fake-react-test-runtime';
import type * as Flow from './auth-flow';
import type { AuthFlowDeps } from './auth-flow';
import { AUTH_TROUBLE } from './auth-outcomes';

const mocks = vi.hoisted(() => ({
  login: vi.fn(),
  /** What the screen's submit runs; the real flow unless a test replaces it. */
  box: null as ((box: { shown: boolean; heldFocus: boolean }) => void) | null,
  submit: null as ((d: AuthFlowDeps) => Promise<void>) | null,
  kept: new Map<string, string>(),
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
  storage: {
    getItem: (key: string) => mocks.kept.get(key) ?? null,
    setItem: (key: string, value: string) => void mocks.kept.set(key, value),
    removeItem: (key: string) => void mocks.kept.delete(key),
  },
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
vi.mock('./components/use-auth-load', () => ({
  useAuthLoad: () => ({ phase: 'form', leaving: false }),
}));
vi.mock('./use-auth-fit', () => ({
  useAuthFit: () => ({ form: { current: null }, brand: { current: null } }),
}));
vi.mock('./human-check/use-human-check', () => ({
  useHumanCheck: (_view: unknown, onBox: typeof mocks.box) => {
    mocks.box = onBox;
    return { shown: null, ask: () => Promise.resolve(undefined) };
  },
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
  mocks.kept.clear();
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

  it('a link in the panel works while the box waits for a person, and not while the call does', async () => {
    mocks.login.mockReturnValue(new Promise(() => undefined));
    const a = screen();
    a.field('email').onChangeText('coach@example.com');
    a.field('password').onChangeText('correct-horse');
    a.submit();
    await settle();
    a.go('forgot');
    expect(screen().state.view).toBe('signin');
    mocks.box?.({ shown: true, heldFocus: false });
    a.go('forgot');
    expect(screen().state).toMatchObject({ view: 'forgot', phase: 'idle' });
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

describe('"Remember my email" (ADR-0031, 5)', () => {
  const KEY = 'gymos.rememberedEmail';

  it('a ticked sign-in stores the email and nothing else; the next visit shows it ticked', async () => {
    mocks.login.mockResolvedValue({ accessToken: 't', expiresIn: 1, me: { id: 'u' } });
    const a = screen();
    a.field('email').onChangeText(' coach@example.com ');
    a.field('password').onChangeText('correct-horse');
    a.remember(true);
    expect(mocks.kept.size).toBe(0);
    a.submit();
    await settle();
    expect([...mocks.kept]).toEqual([[KEY, 'coach@example.com']]);
    resetRuntime();
    const next = screen();
    expect(next.field('email').value).toBe('coach@example.com');
    expect(next.field('password').value).toBe('');
    expect(next.state.remember).toBe(true);
  });

  it('"Not you?" removes it from the device at once', () => {
    mocks.kept.set(KEY, 'coach@example.com');
    screen().forgetEmail();
    expect(mocks.kept.size).toBe(0);
    expect(screen().field('email').value).toBe('');
  });

  it('"Not you?" does nothing while a sign-in waits', async () => {
    mocks.kept.set(KEY, 'coach@example.com');
    mocks.login.mockReturnValue(new Promise(() => undefined));
    const a = screen();
    a.field('password').onChangeText('correct-horse');
    a.submit();
    await settle();
    a.forgetEmail();
    expect(mocks.kept.get(KEY)).toBe('coach@example.com');
  });
});
