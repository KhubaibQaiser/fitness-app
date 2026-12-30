import { dehydrate, QueryClient, type DehydratedState } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { api, getApiClientConfig, type PublicConfig } from '@gymos/contracts';
import { hydrateStorage, storage } from '@gymos/platform';
import {
  applyTenantBrand,
  COMPILED_BRAND,
  deriveBrandTheme,
  readTenantBrand,
  tenantBrandFrom,
} from '@gymos/ui';
import { qk } from '../api/query-keys';

/** The last brand the phone read from the API: a launch's fallback when its read fails or is late. */
export const LAST_BRAND_KEY = 'gymos.tenantBrand';

export type TenantBrand = {
  /** Null until a brand is on the themes; the caller then mounts its Tamagui provider keyed by it. */
  brand: string | null;
  /** The public config this launch read, for the app's query cache, so `usePublicConfig` doesn't read it again. */
  queries?: DehydratedState;
};

const seeded = (config: PublicConfig): DehydratedState => {
  // Dropped once dehydrated: without an infinite gcTime its query leaves a 5-minute timer behind.
  const client = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity } } });
  client.setQueryData(qk.config, config);
  return dehydrate(client);
};

// This launch's brand status, for the splash screen in app/_layout.tsx (one MobileProviders per app).
let settled = false;
const waiting = new Set<() => void>();
const settle = () => {
  settled = true;
  for (const resolve of waiting) resolve();
  waiting.clear();
};

/**
 * Resolves true once this launch's brand is on the themes: read in time, fallen back, or timed out after
 * BRAND_READ_TIMEOUT_MS, so the splash never waits forever. Never false; typed boolean so app/_layout.tsx can
 * await it inside the splash condition, as it does F2's `fontsSettled()`.
 */
export const brandSettled = (): Promise<boolean> =>
  settled
    ? Promise.resolve(true)
    : new Promise<boolean>((resolve) => waiting.add(() => resolve(true)));

/**
 * Native: the tenant's brand, put on the themes once per launch, before anything of the app mounts: only a
 * Tamagui provider mounted after the update reads it, so `brand` is null until then. The launch waits for the
 * read of `/v1/config/public`, at most BRAND_READ_TIMEOUT_MS, and applies a brand that lands in time. A read
 * that fails or is late takes the interim fallback (the last brand read, else the built-in brand, the cause
 * logged), pending the owner's plan for failed brand reads; a late read is kept for the next launch. Nothing
 * remounts a running app.
 */
export const useTenantBrand = (): TenantBrand => {
  const [state, setState] = useState<TenantBrand>({ brand: null });
  useEffect(function loadTenantBrandAtLaunch() {
    let active = true;
    settled = false;
    const where = { operation: 'native start', host: getApiClientConfig().baseUrl };
    let step = 'reading the stored brand';
    const start = async () => {
      await hydrateStorage();
      const last = storage.getItem(LAST_BRAND_KEY);
      const stored = last === null ? null : deriveBrandTheme(last);
      step = `applying the brand from ${where.host}`;
      const read = await readTenantBrand<PublicConfig>(() =>
        api.publicConfig().then((data) => ({ ok: true as const, data })),
      );
      const brand = tenantBrandFrom(read, where, stored?.brand ?? COMPILED_BRAND);
      if ('payload' in read) storage.setItem(LAST_BRAND_KEY, brand.brand);
      else
        void read.late?.then((late) => {
          if ('brand' in late) storage.setItem(LAST_BRAND_KEY, late.brand.brand);
          else
            console.error(
              `Tenant brand (${where.operation}): the late read from ${where.host} failed: ${late.error instanceof Error ? late.error.message : String(late.error)}; nothing kept`,
            );
        });
      if (!active) return;
      const next: TenantBrand = { brand: applyTenantBrand(brand) };
      if ('payload' in read) next.queries = seeded(read.payload);
      setState(next);
    };
    // A throw (a bad stored value, updateTheme) mustn't hold the spinner, and the stored brand goes with it.
    void start()
      .catch((error: unknown) => {
        // Falling back is safe: a brand is only colours, and the built-in one is the API's no-tenant brand.
        console.error(
          `Tenant brand (${where.operation}): ${step} failed: ${error instanceof Error ? error.message : String(error)}; using the built-in brand ${COMPILED_BRAND}`,
        );
        if (active) setState((s) => (s.brand === null ? { brand: COMPILED_BRAND } : s));
        storage.removeItem(LAST_BRAND_KEY);
      })
      .finally(settle);
    return () => {
      active = false;
    };
  }, []);
  return state;
};
