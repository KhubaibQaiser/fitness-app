import {
  BRAND_FREE_PATHS,
  TENANT_BRAND_STORAGE_KEY,
  TENANT_BRAND_STYLE_ID,
} from '@gymos/ui/tenant-brand';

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

/**
 * The head script's brand step (ADR-0028 W4b, O360, O361), run right after `themeBootstrapScript`. It puts
 * the last brand the app stored in a `<style>` (the same text as `tenantBrandCssFromKeys`) and, on an app
 * route, turns it on with `data-tenant-brand`; on an app route with no valid stored brand it sets
 * `data-brand-pending`, the splash (globals.css), until the app's read of `/v1/config/public` returns. Public
 * pages show the GymOS default (O361). Only `#RRGGBB` values under plain key names reach the CSS. It writes
 * nothing. Its catch is on purpose: storage that cannot be read counts as nothing stored, so the splash, not
 * the default brand, covers an app route, and the app's read lifts it.
 */
export const brandBootstrapScript = (): string =>
  `(function(){var r=document.documentElement,p=location.pathname.replace(/\\/$/,"")||"/",app=${JSON.stringify(BRAND_FREE_PATHS)}.indexOf(p)<0;try{var s=JSON.parse(localStorage.getItem(${JSON.stringify(TENANT_BRAND_STORAGE_KEY)})||"null"),ok=!!s&&typeof s==="object",css="";["light","dark"].forEach(function(m){var k=ok?s[m]:null,d="";if(!k||typeof k!=="object"){ok=false;return}for(var n in k){if(!/^[A-Za-z0-9]+$/.test(n)||!/^#[0-9A-Fa-f]{6}$/.test(k[n]))ok=false;d+="--"+n+":"+k[n]+" !important;"}css+="html[data-tenant-brand].t_"+m+",html[data-tenant-brand] .t_"+m+"{"+d+"}"});if(ok){var e=document.createElement("style");e.id=${JSON.stringify(TENANT_BRAND_STYLE_ID)};e.textContent=css;document.head.appendChild(e);if(app)r.setAttribute("data-tenant-brand","")}else if(app)r.setAttribute("data-brand-pending","")}catch(e){if(app)r.setAttribute("data-brand-pending","")}})();`;
