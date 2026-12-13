'use client';

import { useTenantBrandSync } from './use-tenant-brand-sync';

/** Keeps the tenant's brand on the page and on the device; draws nothing (ADR-0028 W4b). */
export const TenantBrandSync = () => {
  useTenantBrandSync();
  return null;
};
