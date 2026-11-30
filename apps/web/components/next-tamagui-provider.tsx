import { cookies } from 'next/headers';
import { type ReactNode } from 'react';
import { parseThemeMode, SYSTEM_SCHEME_KEY, type ThemeMode } from '@gymos/platform';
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
 * Server half: reads the OS mode the first-paint script left in its hint cookie, so SSR renders a System
 * user's mode instead of light, and the tenant's brand, so the first paint carries it. `initialTheme` is the
 * forced preference the root layout reads.
 */
export const NextTamaguiProvider = async ({
  children,
  initialTheme,
}: {
  children: ReactNode;
  initialTheme?: ThemeMode;
}) => {
  const [jar, brand] = await Promise.all([cookies(), loadTenantBrand()]);
  const systemScheme = parseThemeMode(jar.get(SYSTEM_SCHEME_KEY)?.value) ?? undefined;
  return (
    <NextTamaguiClientProvider
      brand={brand}
      initialTheme={initialTheme}
      systemScheme={systemScheme}
    >
      {children}
    </NextTamaguiClientProvider>
  );
};
