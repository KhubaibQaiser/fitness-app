export type ThemeMode = 'light' | 'dark';

/** The stored choice: follow the system (the default), or force one mode. */
export type ThemePreference = 'system' | ThemeMode;

export type ThemeModeState = {
  /** The mode on screen. */
  mode: ThemeMode;
  /** The stored choice; `system` follows the OS. */
  preference: ThemePreference;
  setMode: (preference: ThemePreference) => void;
  toggle: () => void;
};

/** Cookie name on web, storage key on native. The blocking first-paint script reads it on web. */
export const THEME_MODE_KEY = 'gymos.themePreference';

/** A forced mode, or null when the stored value is `system`, missing or unknown. */
export const parseThemeMode = (value: string | null | undefined): ThemeMode | null =>
  value === 'light' || value === 'dark' ? value : null;

export const parseThemePreference = (value: string | null | undefined): ThemePreference =>
  parseThemeMode(value) ?? 'system';

/** Web: the stored preference in a `document.cookie` string; missing or unknown reads as System. */
export const themePreferenceFromCookies = (cookies: string): ThemePreference =>
  parseThemePreference(
    cookies
      .split('; ')
      .find((c) => c.startsWith(`${THEME_MODE_KEY}=`))
      ?.slice(THEME_MODE_KEY.length + 1),
  );

export const resolveThemeMode = ({
  preference,
  prefersDark,
}: {
  preference: ThemePreference;
  prefersDark: boolean;
}): ThemeMode => (preference === 'system' ? (prefersDark ? 'dark' : 'light') : preference);

/**
 * Runs in `<head>` before the body paints, the same text on every page (the shell is static, ADR-0028
 * Decision 5). A stored Light or Dark wins; System, a missing or an unknown value follow the OS. It sets the
 * Tamagui theme class, `data-theme` and `color-scheme` on `<html>`, and writes nothing. Its catch is on
 * purpose: a failed read must not block the page, Tamagui's `prefers-color-scheme` CSS still covers System,
 * and the theme provider applies the mode after hydration.
 */
export const themeBootstrapScript = (): string =>
  `(function(){try{var m=document.cookie.match(/(?:^|; )gymos\\.themePreference=(light|dark)(?:;|$)/);var mode=m?m[1]:window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";var r=document.documentElement;r.dataset.theme=mode;r.style.colorScheme=mode;r.classList.remove("t_light","t_dark");r.classList.add("t_"+mode)}catch(e){}})();`;

/**
 * Keeps `data-theme` (the page background in globals.css) and `color-scheme` in step after hydration. The
 * `t_light`/`t_dark` class has one writer once React runs: Tamagui's root theme (`addThemeClassName: 'html'`).
 */
export const applyThemeToDocument = (mode: ThemeMode): void => {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.dataset.theme = mode;
  root.style.colorScheme = mode;
};

/** Not HttpOnly: the first-paint script reads it. Secure on https. */
export const persistThemePreferenceCookie = (preference: ThemePreference): void => {
  if (typeof document === 'undefined') return;
  const secure =
    typeof location !== 'undefined' && location.protocol === 'https:' ? '; Secure' : '';
  document.cookie = `${THEME_MODE_KEY}=${preference}; Path=/; Max-Age=31536000; SameSite=Lax${secure}`;
};
