import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';
import {
  parseThemeMode,
  parseThemePreference,
  persistThemePreferenceCookie,
  resolveThemeMode,
  THEME_MODE_KEY,
  themeBootstrapScript,
  themePreferenceFromCookies,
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
  // /login with no hint: the route gate after the theme step stays put (its own tests: route-gate-script.test.ts).
  const location = { pathname: '/login', replace: () => undefined };
  runInNewContext(themeBootstrapScript(), { document, window, location });
  return {
    mode: root.dataset.theme,
    colorScheme: root.style.colorScheme,
    classes: [...classes],
    writes,
  };
};

describe('first-paint script', () => {
  it('follows the system when nothing is stored', () => {
    expect(bootstrap('', true)).toMatchObject({ mode: 'dark', classes: ['t_dark'] });
    expect(bootstrap('', false)).toMatchObject({ mode: 'light', classes: ['t_light'] });
  });

  // The shell is static HTML with no server read, so nothing reads a hint (ADR-0028 W1a): the script writes nothing.
  it.each(['', `${THEME_MODE_KEY}=system`, `${THEME_MODE_KEY}=light`, `${THEME_MODE_KEY}=dark`])(
    'writes no cookie (cookie %j)',
    (cookie) => {
      expect(bootstrap(cookie, true).writes).toEqual([]);
      expect(bootstrap(cookie, false).writes).toEqual([]);
    },
  );

  it('reads an unknown stored value as System', () => {
    expect(bootstrap(`${THEME_MODE_KEY}=sepia`, true)).toMatchObject({
      mode: 'dark',
      classes: ['t_dark'],
    });
    expect(bootstrap(`${THEME_MODE_KEY}=darkish`, false)).toMatchObject({
      mode: 'light',
      classes: ['t_light'],
    });
  });

  it('sets color-scheme, so form controls and scrollbars draw in the mode', () => {
    expect(bootstrap(`${THEME_MODE_KEY}=dark`, false).colorScheme).toBe('dark');
    expect(bootstrap('', false).colorScheme).toBe('light');
  });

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

describe('reading the preference cookie', () => {
  it('finds it among other cookies and reads anything else as System', () => {
    expect(themePreferenceFromCookies(`a=1; ${THEME_MODE_KEY}=dark; b=2`)).toBe('dark');
    expect(themePreferenceFromCookies(`${THEME_MODE_KEY}=light`)).toBe('light');
    expect(themePreferenceFromCookies(`${THEME_MODE_KEY}=system`)).toBe('system');
    expect(themePreferenceFromCookies(`${THEME_MODE_KEY}=sepia`)).toBe('system');
    expect(themePreferenceFromCookies(`x${THEME_MODE_KEY}=dark`)).toBe('system');
    expect(themePreferenceFromCookies('')).toBe('system');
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

  it('marks the cookie Secure on https', () => {
    const doc = { cookie: '' };
    Reflect.set(globalThis, 'document', doc);
    Reflect.set(globalThis, 'location', { protocol: 'https:' });
    try {
      persistThemePreferenceCookie('dark');
    } finally {
      Reflect.deleteProperty(globalThis, 'document');
      Reflect.deleteProperty(globalThis, 'location');
    }
    expect(doc.cookie).toBe(
      `${THEME_MODE_KEY}=dark; Path=/; Max-Age=31536000; SameSite=Lax; Secure`,
    );
  });
});
