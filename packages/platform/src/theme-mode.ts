import { poolColors, poolPlaces, SKY_HOUR_MAX, SKY_HOUR_MIN } from '@gymos/ui/sky-maths';
import {
  BRAND_FREE_PATHS,
  BRAND_READ_TIMEOUT_MS,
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
  `(function(){try{var m=document.cookie.match(/(?:^|; )gymos\\.themePreference=(light|dark)(?:;|$)/);var mode=m?m[1]:window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";var r=document.documentElement;r.dataset.theme=mode;r.style.colorScheme=mode;r.classList.remove("t_light","t_dark");r.classList.add("t_"+mode)}catch(e){}})();` +
  routeGateScript();

/** Pages a live session skips; every other page needs one (ADR-0028 Decision 2). */
const PUBLIC_PATHS = ['/login', '/signup', '/forgot-password'];

/**
 * The head script's route gate (ADR-0028 Decision 2, W2): a UX gate only, the API's per-route checks stay the
 * security gate. It reads `gymos_hint` the way `readSessionHint` and `isSessionHintLive` do (ADR-0029 Z3): live
 * only for `<accessExp>.<sessionExp>` with sessionExp in the future, so `signed-out`, an expired session, a
 * missing or a malformed hint are all signed out. A page with no live hint goes to /login; /login, /signup and
 * /forgot-password with one go to /. Both sides read the one cookie the same way, so they cannot bounce. It hides
 * the page before leaving, so the wrong screen never paints. Static files (`/sw.js`, images) never run it.
 * `/dev/today` and `/dev/calendar` stay open in development: their fixture pages need no session.
 */
export const routeGateScript = (nodeEnv: string | undefined = process.env.NODE_ENV): string => {
  const open = nodeEnv === 'development' ? ['/dev/today', '/dev/calendar'] : [];
  return `(function(){var p=location.pathname;var pub=${JSON.stringify(PUBLIC_PATHS)}.some(function(x){return p===x||p.indexOf(x+"/")===0});var m=document.cookie.match(/(?:^|;\\s*)gymos_hint=([^;]*)/);var s=m?/^(\\d{1,12})\\.(\\d{1,12})$/.exec(m[1]):null;var live=s!==null&&Number(s[2])*1000>Date.now();var to=pub?(live?"/":null):live||${JSON.stringify(open)}.indexOf(p)>=0?null:"/login";if(to!==null){document.documentElement.style.visibility="hidden";location.replace(to)}})();`;
};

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

/** The splash's sky is sampled at this step, so the head script carries the app's sky without its sums. */
const SPLASH_SKY_STEP_HOURS = 0.5;

/** A sample holds these in order; the places are percentages of the screen. */
const SPLASH_SKY_PLACES = ['sun-x', 'sun-y', 'cool-x', 'cool-y'];
const SPLASH_SKY_NAMES = [
  ...SPLASH_SKY_PLACES,
  'sun-light',
  'cool-light',
  'sun-dark',
  'cool-dark',
].map((name) => `--splash-${name}`);

const percent = (fraction: number): number => Math.round(fraction * 10000) / 100;

const hex = (rgb: string): string =>
  `#${(rgb.match(/\d+/g) ?? []).map((n) => Number(n).toString(16).padStart(2, '0')).join('')}`;

const splashSkySamples = (): (number | string)[][] =>
  Array.from({ length: (SKY_HOUR_MAX - SKY_HOUR_MIN) / SPLASH_SKY_STEP_HOURS + 1 }, (_, step) => {
    const hour = SKY_HOUR_MIN + step * SPLASH_SKY_STEP_HOURS;
    const { sun, cool } = poolPlaces(hour, 1, 1);
    const light = poolColors(hour, 'light');
    const dark = poolColors(hour, 'dark');
    return [
      ...[sun.x, sun.y, cool.x, cool.y].map(percent),
      ...[light.sun, light.cool, dark.sun, dark.cool].map(hex),
    ];
  });

/** Puts the app's sky for the clock's hour, to the nearest step, under the splash (O646). */
const splashSkyScript = (): string =>
  `if(r.hasAttribute("data-brand-pending")){var f=${JSON.stringify(splashSkySamples())},t=new Date(),v=f[Math.max(0,Math.min(f.length-1,Math.round((t.getHours()+t.getMinutes()/60-${SKY_HOUR_MIN})/${SPLASH_SKY_STEP_HOURS})))];${JSON.stringify(SPLASH_SKY_NAMES)}.forEach(function(n,i){r.style.setProperty(n,i<${SPLASH_SKY_PLACES.length}?v[i]+"%":v[i])})}`;

/**
 * The head script's brand step (ADR-0028 W4b, O360, O361), run right after `themeBootstrapScript`. It puts
 * the last brand the app stored in a `<style>` (the same text as `tenantBrandCssFromKeys`) and, on an app
 * route, turns it on with `data-tenant-brand`; on an app route with no valid stored brand it sets
 * `data-brand-pending`, the splash (globals.css), until the app's read of `/v1/config/public` returns. Public
 * pages show the GymOS default (O361). Only `#RRGGBB` values under plain key names reach the CSS. It writes
 * nothing. Its catch is on purpose: storage that cannot be read counts as nothing stored, so the splash, not
 * the default brand, covers an app route, and the app's read lifts it. A hard cap at native's
 * BRAND_READ_TIMEOUT_MS lifts a splash nothing else has lifted (a hung or offline read, chunks that never load,
 * a root error) and sets `data-brand-capped`, so the app never puts it back: the GymOS default shows, nothing
 * is stored, and one line is logged, as for a failed read (O360 ruling 2026-12-13).
 */
export const brandBootstrapScript = (): string =>
  `(function(){var r=document.documentElement,p=location.pathname.replace(/\\/$/,"")||"/",app=${JSON.stringify(BRAND_FREE_PATHS)}.indexOf(p)<0;try{var s=JSON.parse(localStorage.getItem(${JSON.stringify(TENANT_BRAND_STORAGE_KEY)})||"null"),ok=!!s&&typeof s==="object",css="";["light","dark"].forEach(function(m){var k=ok?s[m]:null,d="";if(!k||typeof k!=="object"){ok=false;return}for(var n in k){if(!/^[A-Za-z0-9]+$/.test(n)||!/^#[0-9A-Fa-f]{6}$/.test(k[n]))ok=false;d+="--"+n+":"+k[n]+" !important;"}css+="html[data-tenant-brand].t_"+m+",html[data-tenant-brand] .t_"+m+"{"+d+"}"});if(ok){var e=document.createElement("style");e.id=${JSON.stringify(TENANT_BRAND_STYLE_ID)};e.textContent=css;document.head.appendChild(e);if(app)r.setAttribute("data-tenant-brand","")}else if(app)r.setAttribute("data-brand-pending","")}catch(e){if(app)r.setAttribute("data-brand-pending","")}${splashSkyScript()}setTimeout(function(){if(r.hasAttribute("data-brand-pending")){r.removeAttribute("data-brand-pending");console.error("Tenant brand (web): no brand within ${BRAND_READ_TIMEOUT_MS} ms; showing the GymOS default, nothing stored")}r.setAttribute("data-brand-capped","")},${BRAND_READ_TIMEOUT_MS})})();`;
