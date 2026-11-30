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

/** Cookie name on web, storage key on native. SSR and the blocking first-paint script both read it. */
export const THEME_MODE_KEY = 'gymos.themePreference';

/**
 * Web: the OS mode the page last saw (the first-paint script and the live OS listener both write it). SSR
 * reads it, since it can't see the OS itself.
 */
export const SYSTEM_SCHEME_KEY = 'gymos.systemScheme';

const COOKIE_ATTRIBUTES = '; Path=/; Max-Age=31536000; SameSite=Lax';

/** A forced mode, or null when the stored value is `system`, missing or unknown. */
export const parseThemeMode = (value: string | null | undefined): ThemeMode | null =>
  value === 'light' || value === 'dark' ? value : null;

export const parseThemePreference = (value: string | null | undefined): ThemePreference =>
  parseThemeMode(value) ?? 'system';

export const resolveThemeMode = ({
  preference,
  prefersDark,
}: {
  preference: ThemePreference;
  prefersDark: boolean;
}): ThemeMode => (preference === 'system' ? (prefersDark ? 'dark' : 'light') : preference);

/**
 * Runs before hydration. A forced mode in the preference cookie wins; otherwise the OS preference. It never
 * writes the preference, so System stays System, but it writes the OS mode to the hint cookie for the next
 * load's SSR. Its catch is on purpose: a failed read must not block the page, and ThemeModeProvider applies
 * the mode after hydration anyway.
 */
export const themeBootstrapScript = (): string =>
  `(function(){try{var os=window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";var m=document.cookie.match(/(?:^|; )gymos\\.themePreference=(light|dark)/);document.cookie="${SYSTEM_SCHEME_KEY}="+os+"${COOKIE_ATTRIBUTES}";var mode=m?m[1]:os;var r=document.documentElement;r.dataset.theme=mode;r.style.colorScheme=mode;r.classList.remove("t_light","t_dark");r.classList.add(mode==="dark"?"t_dark":"t_light")}catch(e){}})();`;

export const applyThemeToDocument = (mode: ThemeMode): void => {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.dataset.theme = mode;
  root.style.colorScheme = mode;
  root.classList.remove('t_light', 't_dark');
  root.classList.add(mode === 'dark' ? 't_dark' : 't_light');
};

export const persistThemePreferenceCookie = (preference: ThemePreference): void => {
  if (typeof document === 'undefined') return;
  document.cookie = `${THEME_MODE_KEY}=${preference}${COOKIE_ATTRIBUTES}`;
};

/** Keeps the hint current after a live OS change, so the next full load's SSR paints the new mode. */
export const persistSystemSchemeCookie = (os: ThemeMode): void => {
  if (typeof document === 'undefined') return;
  document.cookie = `${SYSTEM_SCHEME_KEY}=${os}${COOKIE_ATTRIBUTES}`;
};
