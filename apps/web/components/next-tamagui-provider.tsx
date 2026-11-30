import { cookies } from 'next/headers';
import { type ReactNode } from 'react';
import { parseThemeMode, SYSTEM_SCHEME_KEY, type ThemeMode } from '@gymos/platform';
import { NextTamaguiClientProvider } from './next-tamagui-provider-client';

/**
 * Server half: reads the OS mode the first-paint script left in its hint cookie, so SSR renders a System
 * user's mode instead of light. `initialTheme` is the forced preference the root layout reads.
 */
export const NextTamaguiProvider = async ({
  children,
  initialTheme,
}: {
  children: ReactNode;
  initialTheme?: ThemeMode;
}) => {
  const systemScheme = parseThemeMode((await cookies()).get(SYSTEM_SCHEME_KEY)?.value) ?? undefined;
  return (
    <NextTamaguiClientProvider initialTheme={initialTheme} systemScheme={systemScheme}>
      {children}
    </NextTamaguiClientProvider>
  );
};
