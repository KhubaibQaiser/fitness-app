import { act, renderHook } from '@testing-library/react-native';
import { SYSTEM_SCHEME_KEY, THEME_MODE_KEY, type ThemeMode } from '@gymos/platform';
import type * as WebHook from '../../../../packages/platform/src/theme-mode-hooks/use-theme-preference';

/**
 * The web theme hook (F1b). This suite has the workspace's only React test renderer, so it runs the web file
 * here with `matchMedia` and `document` stubbed. The explicit `.ts` path skips the `.native` resolution.
 */

// @gymos/platform's index loads native storage.
jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual<object>('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

const { useThemePreference } = jest.requireActual<typeof WebHook>(
  '../../../../packages/platform/src/theme-mode-hooks/use-theme-preference.ts',
);

type Listener = (event: { matches: boolean }) => void;
const query = {
  matches: false,
  addEventListener: jest.fn<undefined, ['change', Listener]>(),
  removeEventListener: jest.fn<undefined, ['change', Listener]>(),
};
const cookieWrites: string[] = [];
const documentStub = {
  set cookie(value: string) {
    cookieWrites.push(value);
  },
  documentElement: {
    dataset: {} as Record<string, string>,
    style: {} as Record<string, string>,
    classList: { add: jest.fn(), remove: jest.fn() },
  },
};

beforeEach(() => {
  query.matches = false;
  query.addEventListener.mockClear();
  query.removeEventListener.mockClear();
  cookieWrites.length = 0;
  Reflect.set(globalThis, 'matchMedia', () => query);
  Reflect.set(globalThis, 'document', documentStub);
});
afterEach(() => {
  Reflect.deleteProperty(globalThis, 'matchMedia');
  Reflect.deleteProperty(globalThis, 'document');
});

const mount = (initialMode?: ThemeMode, systemScheme?: ThemeMode) => {
  const modes: ThemeMode[] = [];
  return renderHook(() => {
    const state = useThemePreference(initialMode, systemScheme);
    modes.push(state.mode);
    return state;
  }).then((hook) => ({ ...hook, modes }));
};

describe('web theme mode', () => {
  // SSR renders the same tree, so a System user on a dark OS gets a dark first paint (review B1).
  it('starts from the first-paint script hint, before any effect runs', async () => {
    query.matches = true;
    const { modes, result } = await mount(undefined, 'dark');

    expect(modes[0]).toBe('dark');
    expect(result.current).toMatchObject({ mode: 'dark', preference: 'system' });
  });

  it('follows prefers-color-scheme live, and unsubscribes on unmount', async () => {
    const { result, unmount } = await mount();
    expect(query.addEventListener).toHaveBeenCalledWith('change', expect.any(Function));
    const listener = query.addEventListener.mock.calls[0]?.[1];
    if (!listener) throw new Error('No change listener');

    await act(() => listener({ matches: true }));
    expect(result.current.mode).toBe('dark');

    await unmount();
    expect(query.removeEventListener).toHaveBeenCalledWith('change', listener);
  });

  // Otherwise the next full load's SSR paints the OS mode from before the change (review 2, N4).
  it.each([
    [true, 'dark'],
    [false, 'light'],
  ] as const)('rewrites the hint when the OS changes to dark=%s', async (matches, os) => {
    query.matches = !matches;
    await mount();
    const listener = query.addEventListener.mock.calls[0]?.[1];
    if (!listener) throw new Error('No change listener');

    await act(() => listener({ matches }));

    expect(cookieWrites).toEqual([
      `${SYSTEM_SCHEME_KEY}=${os}; Path=/; Max-Age=31536000; SameSite=Lax`,
    ]);
  });

  it('persists setMode to the cookie and stops following the OS', async () => {
    const { result } = await mount();

    await act(() => result.current.setMode('dark'));

    expect(result.current).toMatchObject({ mode: 'dark', preference: 'dark' });
    expect(cookieWrites).toEqual([
      `${THEME_MODE_KEY}=dark; Path=/; Max-Age=31536000; SameSite=Lax`,
    ]);
    const listener = query.addEventListener.mock.calls[0]?.[1];
    await act(() => listener?.({ matches: false }));
    expect(result.current.mode).toBe('dark');
  });
});
