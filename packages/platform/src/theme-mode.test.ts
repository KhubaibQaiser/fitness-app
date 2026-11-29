import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';
import {
  parseThemeMode,
  parseThemePreference,
  persistThemePreferenceCookie,
  resolveThemeMode,
  SYSTEM_SCHEME_KEY,
  THEME_MODE_KEY,
  themeBootstrapScript,
} from './theme-mode';

describe('theme preference', () => {
  it('stores System, Light or Dark, and anything else reads as System (the default)', () => {
    expect(parseThemePreference('light')).toBe('light');
    expect(parseThemePreference('dark')).toBe('dark');
    expect(parseThemePreference('system')).toBe('system');
    expect(parseThemePreference(undefined)).toBe('system');
    expect(parseThemePreference(null)).toBe('system');
    expect(parseThemePreference('sepia')).toBe('system');
  });

  it('gives SSR a forced mode only for Light and Dark', () => {
    expect(parseThemeMode('light')).toBe('light');
    expect(parseThemeMode('dark')).toBe('dark');
    expect(parseThemeMode('system')).toBeNull();
    expect(parseThemeMode(undefined)).toBeNull();
  });

  it('follows the system for System, and forces Light and Dark', () => {
    expect(resolveThemeMode({ preference: 'system', prefersDark: true })).toBe('dark');
    expect(resolveThemeMode({ preference: 'system', prefersDark: false })).toBe('light');
    expect(resolveThemeMode({ preference: 'light', prefersDark: true })).toBe('light');
    expect(resolveThemeMode({ preference: 'dark', prefersDark: false })).toBe('dark');
  });
});

/** Runs the first-paint script against a stand-in document and OS preference. */
const bootstrap = (cookie: string, prefersDark: boolean) => {
  const classes = new Set<string>();
  const root = {
    dataset: {} as Record<string, string>,
    style: {} as Record<string, string>,
    classList: {
      add: (c: string) => classes.add(c),
      remove: (...cs: string[]) => cs.forEach((c) => classes.delete(c)),
    },
  };
  // Reads return the request's cookies; each write is recorded, as a browser sets one cookie per write.
  const writes: string[] = [];
  const document = {
    get cookie() {
      return cookie;
    },
    set cookie(value: string) {
      writes.push(value);
    },
    documentElement: root,
  };
  const window = { matchMedia: () => ({ matches: prefersDark }) };
  runInNewContext(themeBootstrapScript(), { document, window });
  return { mode: root.dataset.theme, classes: [...classes], writes };
};

const hint = (os: 'light' | 'dark') =>
  `${SYSTEM_SCHEME_KEY}=${os}; Path=/; Max-Age=31536000; SameSite=Lax`;

describe('first-paint script', () => {
  it('follows the system when nothing is stored', () => {
    expect(bootstrap('', true)).toMatchObject({ mode: 'dark', classes: ['t_dark'] });
    expect(bootstrap('', false)).toMatchObject({ mode: 'light', classes: ['t_light'] });
  });

  // SSR reads the hint on the next load, so a System user's first paint matches the OS (review B1).
  it.each(['', `${THEME_MODE_KEY}=system`, `${THEME_MODE_KEY}=light`, `${THEME_MODE_KEY}=dark`])(
    'writes the OS mode to the hint cookie and leaves the preference cookie alone (cookie %j)',
    (cookie) => {
      expect(bootstrap(cookie, true).writes).toEqual([hint('dark')]);
      expect(bootstrap(cookie, false).writes).toEqual([hint('light')]);
    },
  );

  // A new key with no migration: every visitor starts on System (the owner's answer, F1b).
  it('ignores the old theme cookie', () => {
    expect(THEME_MODE_KEY).not.toBe('gymos.themeMode');
    expect(bootstrap('gymos.themeMode=dark', false).mode).toBe('light');
  });

  it('follows the system for a stored System', () => {
    expect(bootstrap(`${THEME_MODE_KEY}=system`, true).mode).toBe('dark');
    expect(bootstrap(`${THEME_MODE_KEY}=system`, false).mode).toBe('light');
  });

  it('keeps a forced mode over the system', () => {
    expect(bootstrap(`a=1; ${THEME_MODE_KEY}=light`, true).mode).toBe('light');
    expect(bootstrap(`${THEME_MODE_KEY}=dark`, false).mode).toBe('dark');
  });
});

describe('persisting the preference', () => {
  it.each(['system', 'light', 'dark'] as const)('writes %s to the cookie', (preference) => {
    const doc = { cookie: '' };
    Reflect.set(globalThis, 'document', doc);
    try {
      persistThemePreferenceCookie(preference);
    } finally {
      Reflect.deleteProperty(globalThis, 'document');
    }
    expect(doc.cookie).toBe(
      `${THEME_MODE_KEY}=${preference}; Path=/; Max-Age=31536000; SameSite=Lax`,
    );
  });
});
