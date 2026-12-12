import { act, renderHook } from '@testing-library/react-native';
import { THEME_MODE_KEY, type ThemeMode } from '@gymos/platform';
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
let storedCookies = '';
const documentStub = {
  get cookie() {
    return storedCookies;
  },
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
  storedCookies = '';
  documentStub.documentElement.classList.add.mockClear();
  Reflect.set(globalThis, 'matchMedia', () => query);
  Reflect.set(globalThis, 'document', documentStub);
});
afterEach(() => {
  Reflect.deleteProperty(globalThis, 'matchMedia');
  Reflect.deleteProperty(globalThis, 'document');
});

const mount = () => {
  const modes: ThemeMode[] = [];
  return renderHook(() => {
    const state = useThemePreference();
    modes.push(state.mode);
    return state;
  }).then((hook) => ({ ...hook, modes }));
};

describe('web theme mode', () => {
  // The static shell renders light for everyone, so hydration matches; the head script has already painted the
  // real mode, and a layout effect takes it before the browser paints again (ADR-0028 W1a, owner ruling 3).
  it.each([
    ['System on a dark OS', '', true, 'system', 'dark'],
    ['forced Dark on a light OS', `${THEME_MODE_KEY}=dark`, false, 'dark', 'dark'],
    ['forced Light on a dark OS', `a=1; ${THEME_MODE_KEY}=light`, true, 'light', 'light'],
    ['an unknown stored value on a dark OS', `${THEME_MODE_KEY}=sepia`, true, 'system', 'dark'],
  ] as const)(
    '%s: renders light first, then the stored choice',
    async (_case, cookies, os, preference, mode) => {
      storedCookies = cookies;
      query.matches = os;
      const { modes, result } = await mount();

      expect(modes[0]).toBe('light');
      expect(result.current).toMatchObject({ mode, preference });
      // Tamagui's root theme owns the <html> class; this hook keeps only data-theme and color-scheme.
      expect(documentStub.documentElement.classList.add).not.toHaveBeenCalled();
      expect(documentStub.documentElement.style.colorScheme).toBe(mode);
    },
  );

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

  // The static shell has no server read, so no hint cookie (ADR-0028 W1a).
  it.each([true, false])('writes no cookie when the OS changes to dark=%s', async (matches) => {
    query.matches = !matches;
    await mount();
    const listener = query.addEventListener.mock.calls[0]?.[1];
    if (!listener) throw new Error('No change listener');

    await act(() => listener({ matches }));

    expect(cookieWrites).toEqual([]);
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
