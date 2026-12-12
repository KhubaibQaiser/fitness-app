import { type ReactNode } from 'react';
import { brandServerFetch, readTenantBrand, tenantBrandFrom } from '@gymos/ui/tenant-brand';
import { defaultOrigin, serverApiGet } from '../lib/prefetch-coach';
import { NextTamaguiClientProvider } from './next-tamagui-provider-client';

/** The tenant's brand from the API's public config: at most 2 s, cached for the API's max-age. */
const loadTenantBrand = async (): Promise<string> => {
  const host = defaultOrigin();
  const read = await readTenantBrand((signal) =>
    serverApiGet('/v1/config/public', '', brandServerFetch(fetch, signal), host),
  );
  return tenantBrandFrom(read, { operation: 'web server render', host }).brand;
};

/**
 * Server half: the tenant's brand, so the first paint carries it. It reads no theme: the head script sets the
 * mode on <html> before paint (ADR-0028 W1a).
 */
export const NextTamaguiProvider = async ({ children }: { children: ReactNode }) => {
  const brand = await loadTenantBrand();
  return <NextTamaguiClientProvider brand={brand}>{children}</NextTamaguiClientProvider>;
};
