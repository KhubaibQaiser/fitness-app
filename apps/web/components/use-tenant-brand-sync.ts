import { useQuery } from '@tanstack/react-query';
import { usePathname } from 'next/navigation';
import { useEffect } from 'react';
import { publicConfigQueryOptions } from '@gymos/app/api';
import { storage } from '@gymos/platform/storage';
import {
  applyTenantBrandKeys,
  logFailedBrandRead,
  showTenantBrand,
  tenantBrandKeysFrom,
} from '@gymos/ui/tenant-brand';

/**
 * ADR-0028 W4b: reads `/v1/config/public` after load (the screens' own query, so one read serves both), puts
 * the brand on the page and keeps its colour keys for the next load's head script (O360). An invalid brand
 * fails the query through `select`. A failed read changes nothing (O131): the brand on the page and the stored
 * copy stay, and the cause is logged.
 */
export const useTenantBrandSync = () => {
  const pathname = usePathname();
  const brand = useQuery({ ...publicConfigQueryOptions(), select: tenantBrandKeysFrom });
  useEffect(
    function applyBrandAndStoreKeys() {
      if (brand.data !== undefined) applyTenantBrandKeys(brand.data, storage);
    },
    [brand.data],
  );
  useEffect(
    function reportBrandReadFailure() {
      if (brand.error !== null) logFailedBrandRead(brand.error);
    },
    [brand.error],
  );
  useEffect(
    function syncBrandVisibility() {
      showTenantBrand(pathname, brand.isError);
    },
    [pathname, brand.isError, brand.data],
  );
};
