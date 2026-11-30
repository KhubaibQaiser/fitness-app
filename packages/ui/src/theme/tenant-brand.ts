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

/**
 * What a public-config read gives the themes. Provisional, pending the owner's answer (F1r report): a config
 * that can't be read or fails validation is logged with its context and the compiled brand is used, because
 * the login screen must render without an API (apps/web/e2e/login.smoke.spec.ts).
 */
export const tenantBrandFrom = (
  outcome: { payload: unknown } | { error: unknown },
  where: string,
): BrandTheme => {
  let reason: unknown;
  if ('payload' in outcome) {
    try {
      return parseTenantBrand(outcome.payload);
    } catch (error) {
      reason = error;
    }
  } else reason = outcome.error;
  console.error(
    `Tenant brand (${where}): GET /v1/config/public failed or was invalid; using the compiled brand ${COMPILED_BRAND}`,
    reason,
  );
  return deriveBrandTheme(COMPILED_BRAND);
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
