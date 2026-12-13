// The tenant's brand applied at runtime (F1 requirement 4, rulings O69): read from `/v1/config/public` and
// derived by `deriveBrandTheme`, so one build recolours itself per tenant. No Tamagui import here, so the web
// server component can read it (`@gymos/ui/tenant-brand`); native applies it with apply-tenant-brand.ts.
import manifest from '../../../../infra/tenants/pilot.json';
import {
  BRAND_KEYS,
  brandThemeKeys,
  deriveBrandTheme,
  withTenantBrand,
  type BrandKey,
  type BrandTheme,
} from '../tokens/brand-theme';
import { legacyAliases } from '../tokens/legacy-aliases';

type Mode = 'light' | 'dark';
const MODES: Mode[] = ['light', 'dark'];

/** The brand the themes are compiled with: the bootstrap manifest's, which the API serves for no tenant. */
export const COMPILED_BRAND = manifest.branding.colors.primary;

const field = (value: unknown, key: string): unknown =>
  typeof value === 'object' && value !== null ? Reflect.get(value, key) : undefined;

/**
 * The client boundary: only `colors.primary` of a public-config payload reaches the themes, and it must be
 * `#RRGGBB`. Throws with context otherwise. Logs any adjustment `deriveBrandTheme` made to the fill.
 */
export const parseTenantBrand = (payload: unknown): BrandTheme => {
  let brand: BrandTheme;
  try {
    brand = deriveBrandTheme(field(field(payload, 'colors'), 'primary'));
  } catch (cause) {
    throw new Error('Public config: invalid tenant brand at colors.primary', { cause });
  }
  for (const line of brand.log) console.warn(line);
  return brand;
};

/** The longest a public-config read may hold the first paint (F1r review 1, B1). */
export const BRAND_READ_TIMEOUT_MS = 2000;

export type PublicConfigRead<T> = { ok: true; data: T } | { ok: false; status: number };
/**
 * A public-config read: its payload and the brand it carries, or why it gave none. A read that missed the
 * timeout carries `late`, the same read's outcome when it lands (an aborted fetch lands as an error).
 */
export type BrandRead<T = unknown> =
  { payload: T; brand: BrandTheme } | { error: unknown; late?: Promise<BrandRead<T>> };

const causeOf = (error: unknown): string =>
  error instanceof Error
    ? error.cause === undefined
      ? error.message
      : `${error.message}: ${causeOf(error.cause)}`
    : String(error);

const outcomeOf = async <T>(read: Promise<PublicConfigRead<T>>): Promise<BrandRead<T>> => {
  try {
    const answer = await read;
    if (!answer.ok) throw new Error(`HTTP ${answer.status}`);
    return { payload: answer.data, brand: parseTenantBrand(answer.data) };
  } catch (error) {
    // Falling back is safe: a brand is only colours, and the built-in one is the API's no-tenant brand.
    return { error };
  }
};

/**
 * One public-config read, as its brand or its cause of failure: an HTTP error, a rejection, a payload that
 * fails validation, or no answer within `timeoutMs`. `get` receives a signal that aborts at the timeout.
 */
export const readTenantBrand = async <T>(
  get: (signal: AbortSignal) => Promise<PublicConfigRead<T>>,
  timeoutMs = BRAND_READ_TIMEOUT_MS,
): Promise<BrandRead<T>> => {
  const controller = new AbortController();
  const outcome = outcomeOf((async () => get(controller.signal))());
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<BrandRead<T>>((resolve) => {
    timer = setTimeout(() => {
      const error = new Error(`no answer within ${timeoutMs} ms`);
      controller.abort(error);
      resolve({ error, late: outcome });
    }, timeoutMs);
  });
  try {
    return await Promise.race([outcome, timeout]);
  } finally {
    clearTimeout(timer);
  }
};

/**
 * The brand a read gives the themes. A read with no brand is logged on one line, with the operation, the API
 * host and the cause, and `fallback` is used: the built-in brand, which the API serves for no tenant, or on
 * native the last good one. Interim, pending the owner's plan for failed brand reads.
 */
export const tenantBrandFrom = (
  read: BrandRead,
  where: { operation: string; host: string },
  fallback = COMPILED_BRAND,
): BrandTheme => {
  if ('brand' in read) return read.brand;
  const used = fallback === COMPILED_BRAND ? 'the built-in brand' : 'the last good brand';
  console.error(
    `Tenant brand (${where.operation}): GET ${where.host}/v1/config/public failed: ${causeOf(read.error)}; using ${used} ${fallback}`,
  );
  return deriveBrandTheme(fallback);
};

const brandKeys: readonly string[] = BRAND_KEYS;
const isBrandKey = (key: string): key is BrandKey => brandKeys.includes(key);

/**
 * Every theme key the brand sets in one mode: the brand slot, through the guardrail (`bg`, `fg`, `border`,
 * `status`, `accent`, `viz`, `glass` and `scrim` stay GymOS's), plus today's names for those keys.
 */
export const tenantThemeKeys = (brand: BrandTheme, mode: Mode): Record<string, string> => {
  const keys = withTenantBrand({}, brandThemeKeys(brand, mode));
  const aliases = Object.entries(legacyAliases).flatMap(([name, key]): [string, string][] =>
    isBrandKey(key) ? [[name, keys[key]]] : [],
  );
  return { ...keys, ...Object.fromEntries(aliases) };
};

/** Web: the brand colour keys kept on the device, one map per mode (O360: nothing but these). */
export type StoredTenantBrand = Record<Mode, Record<string, string>>;

export const storedTenantBrand = (brand: BrandTheme): StoredTenantBrand => ({
  light: tenantThemeKeys(brand, 'light'),
  dark: tenantThemeKeys(brand, 'dark'),
});

/**
 * Web: the brand as CSS variables over the compiled theme CSS, on while `<html>` carries `data-tenant-brand`
 * (app routes only, O361). `!important` makes this layer win whatever selector Tamagui's theme rules use; the
 * nested selector covers sub-themes that redeclare the keys. The head script builds the same text from the
 * stored keys (`brandBootstrapScript`, packages/platform/src/theme-mode.ts).
 */
export const tenantBrandCssFromKeys = (keys: StoredTenantBrand): string =>
  MODES.map((mode) => {
    const declarations = Object.entries(keys[mode])
      .map(([key, hex]) => `--${key}:${hex} !important;`)
      .join('');
    return `html[data-tenant-brand].t_${mode},html[data-tenant-brand] .t_${mode}{${declarations}}`;
  }).join('');

export const tenantBrandCss = (brand: BrandTheme): string =>
  tenantBrandCssFromKeys(storedTenantBrand(brand));

/** Web: where the last brand read is kept for the head script, the one exception to "no device storage" (O360). */
export const TENANT_BRAND_STORAGE_KEY = 'gymos.tenantBrand';
/** Web: the `<style>` the head script and the app put the brand in. */
export const TENANT_BRAND_STYLE_ID = 'gymos-tenant-brand';
/** Web: the public pages, brand-agnostic: they show the GymOS default whatever is stored (O361). */
export const BRAND_FREE_PATHS = ['/login', '/signup', '/forgot-password'] as const;

const isBrandFreePath = (pathname: string): boolean => {
  const path = pathname.replace(/\/$/, '') || '/';
  return BRAND_FREE_PATHS.some((free) => free === path);
};

/** Web: a public-config payload as the colour keys to keep. Throws with context on an invalid brand. */
export const tenantBrandKeysFrom = (payload: unknown): StoredTenantBrand =>
  storedTenantBrand(parseTenantBrand(payload));

/**
 * Web: puts a read brand on the page and keeps its colour keys for the next load's head script, in `store`
 * (the platform storage façade, which is `localStorage` on web; this package cannot import it).
 */
export const applyTenantBrandKeys = (
  keys: StoredTenantBrand,
  store: { getItem: (key: string) => string | null; setItem: (key: string, value: string) => void },
): void => {
  const json = JSON.stringify(keys);
  if (store.getItem(TENANT_BRAND_STORAGE_KEY) !== json)
    store.setItem(TENANT_BRAND_STORAGE_KEY, json);
  let style = document.getElementById(TENANT_BRAND_STYLE_ID);
  if (style === null) {
    style = document.createElement('style');
    style.id = TENANT_BRAND_STYLE_ID;
    document.head.append(style);
  }
  const css = tenantBrandCssFromKeys(keys);
  if (style.textContent !== css) style.textContent = css;
};

/**
 * Web: on an app route, the brand on the page, or the splash while there is none and the read is still out
 * (O360); on a public page, neither (O361). A failed read with nothing stored, or the head script's cap, lifts
 * the splash and shows the GymOS default, so the app is never held behind it.
 */
export const showTenantBrand = (pathname: string, readFailed: boolean): void => {
  const app = !isBrandFreePath(pathname);
  const onPage = document.getElementById(TENANT_BRAND_STYLE_ID) !== null;
  const root = document.documentElement;
  root.toggleAttribute('data-tenant-brand', app && onPage);
  // Past the head script's cap (`data-brand-capped`) the splash never comes back.
  const capped = root.hasAttribute('data-brand-capped');
  root.toggleAttribute('data-brand-pending', app && !onPage && !readFailed && !capped);
};

/** Web: a failed read changes nothing (O131); this says why, on one line. */
export const logFailedBrandRead = (error: unknown): void => {
  const kept =
    document.getElementById(TENANT_BRAND_STYLE_ID) === null
      ? 'no brand stored yet, showing the GymOS default'
      : 'keeping the brand on the page';
  console.error(`Tenant brand (web): GET /v1/config/public failed: ${causeOf(error)}; ${kept}`);
};
