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

/** The last brand the API served, applied at once on the next cold start (F1r review 1, N3). */
export const LAST_BRAND_KEY = 'gymos.tenantBrand';

export type TenantBrand = {
  /** Null until a brand is on the themes; the caller then mounts its Tamagui provider keyed by it. */
  brand: string | null;
  /** The public config this launch read, for the app's query cache, so `usePublicConfig` doesn't read it again. */
  queries?: DehydratedState;
};

const seeded = (config: PublicConfig): DehydratedState => {
  const client = new QueryClient();
  client.setQueryData(qk.config, config);
  return dehydrate(client);
};

/**
 * Native: the tenant's brand, put on the themes once per launch. Only a Tamagui provider mounted after the
 * update reads it, so `brand` is null until then. A brand seen before applies at once from app storage, so a
 * cold start neither waits on the network nor shows the built-in brand; the read of `/v1/config/public` then
 * refreshes it for the next launch, so a live remount never resets navigation. With nothing stored, the app
 * waits for the read, at most BRAND_READ_TIMEOUT_MS.
 */
export const useTenantBrand = (): TenantBrand => {
  const [state, setState] = useState<TenantBrand>({ brand: null });
  useEffect(() => {
    let active = true;
    const where = { operation: 'native start', host: getApiClientConfig().baseUrl };
    const start = async () => {
      await hydrateStorage();
      const last = storage.getItem(LAST_BRAND_KEY);
      const shown = last === null ? null : applyTenantBrand(deriveBrandTheme(last));
      if (shown !== null && active) setState({ brand: shown });
      const read = await readTenantBrand<PublicConfig>(() =>
        api.publicConfig().then((data) => ({ ok: true as const, data })),
      );
      const brand = tenantBrandFrom(read, where, last ?? COMPILED_BRAND);
      if ('payload' in read) storage.setItem(LAST_BRAND_KEY, brand.brand);
      if (!active) return;
      const next: TenantBrand = { brand: shown ?? applyTenantBrand(brand) };
      if ('payload' in read) next.queries = seeded(read.payload);
      setState(next);
    };
    start().catch((error: unknown) => {
      // A throw here (in updateTheme, say) must not hold the spinner for ever. Forget the stored brand too.
      console.error(
        `Tenant brand (${where.operation}): applying the brand from ${where.host} failed: ${error instanceof Error ? error.message : String(error)}; using the built-in brand ${COMPILED_BRAND}`,
      );
      if (active) setState((s) => (s.brand === null ? { brand: COMPILED_BRAND } : s));
      storage.removeItem(LAST_BRAND_KEY);
    });
    return () => {
      active = false;
    };
  }, []);
  return state;
};
