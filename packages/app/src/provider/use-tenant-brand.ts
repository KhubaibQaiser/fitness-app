import { useEffect, useState } from 'react';
import { api, getApiClientConfig } from '@gymos/contracts';
import { applyTenantBrand, readTenantBrand, tenantBrandFrom } from '@gymos/ui';

/**
 * Native: reads the tenant's brand from `/v1/config/public`, for at most BRAND_READ_TIMEOUT_MS, and puts it on
 * the themes, once per launch. Null until then, so the caller holds its tree and then mounts its Tamagui
 * provider keyed by the returned colour: only a provider mounted after the update reads it. A brand changed
 * later applies on the next launch, so a live remount never resets navigation.
 */
export const useTenantBrand = (): string | null => {
  const [brand, setBrand] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    const where = { operation: 'native start', host: getApiClientConfig().baseUrl };
    void readTenantBrand(() =>
      api.publicConfig().then((data) => ({ ok: true as const, data })),
    ).then((read) => {
      if (active) setBrand(applyTenantBrand(tenantBrandFrom(read, where)));
    });
    return () => {
      active = false;
    };
  }, []);
  return brand;
};
