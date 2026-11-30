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
/** The API's own `Cache-Control: max-age` on the public config (apps/api/src/routes/config.ts). */
export const PUBLIC_CONFIG_MAX_AGE_S = 300;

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

type ServerFetch = (
  url: string,
  init: { headers: Headers; signal: AbortSignal; next: { revalidate: number } },
) => Promise<Response>;

/**
 * Web server render: the fetch `serverApiGet` makes for the brand, aborted by the read's signal and kept in
 * Next's data cache for the API's max-age, so a render doesn't wait on the API each time (F1r review 1, N2).
 * It drops `serverApiGet`'s `cache: 'no-store'`, because Next ignores a revalidate that conflicts with it.
 */
export const brandServerFetch =
  (fetchImpl: ServerFetch, signal: AbortSignal) =>
  (url: string, init?: { headers?: Record<string, string> }) =>
    fetchImpl(url, {
      headers: new Headers(init?.headers),
      signal,
      next: { revalidate: PUBLIC_CONFIG_MAX_AGE_S },
    });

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

/**
 * Web: the brand as CSS variables over the compiled theme CSS. `!important` makes this layer win whatever
 * selector Tamagui's theme rules use; the media rules cover a root that carries no theme class. Glass
 * sub-themes set only chrome keys, so they inherit these.
 */
export const tenantBrandCss = (brand: BrandTheme): string => {
  const [light, dark] = MODES.map((mode) =>
    Object.entries(tenantThemeKeys(brand, mode))
      .map(([key, hex]) => `--${key}:${hex} !important;`)
      .join(''),
  );
  return (
    `@media (prefers-color-scheme: light){:root{${light}}}` +
    `@media (prefers-color-scheme: dark){:root{${dark}}}` +
    `.t_light{${light}}.t_dark{${dark}}`
  );
};
