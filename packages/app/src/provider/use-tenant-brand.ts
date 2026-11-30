import { useEffect, useState } from 'react';
import { api } from '@gymos/contracts';
import { applyTenantBrand, tenantBrandFrom } from '@gymos/ui';

/**
 * Native: reads the tenant's brand from `/v1/config/public` and puts it on the themes, once per launch. Null
 * until then, so the caller holds its tree and then mounts its Tamagui provider keyed by the returned colour:
 * only a provider mounted after the update reads it. A brand changed later applies on the next launch, so a
 * live remount never resets navigation.
 */
export const useTenantBrand = (): string | null => {
  const [brand, setBrand] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    void api
      .publicConfig()
      .then(
        (payload) => ({ payload }),
        (error: unknown) => ({ error }),
      )
      .then((outcome) => {
        if (active) setBrand(applyTenantBrand(tenantBrandFrom(outcome, 'native start')));
      });
    return () => {
      active = false;
    };
  }, []);
  return brand;
};
