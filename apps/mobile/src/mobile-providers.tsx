'use client';

import { type ReactNode } from 'react';
import { AppProviders } from '@gymos/app/provider';
import { useTenantBrand } from '@gymos/app/provider/use-tenant-brand';
import { GlassDeckSurface, ThemeModeProvider } from '@gymos/platform';
import {
  ErrorState,
  LoadingState,
  Spinner,
  tamaguiConfig,
  TamaguiProvider,
  ToastHost,
  YStack,
} from '@gymos/ui';
import { configureMobileApiClient } from './configure-mobile-api';
import { useFontGate } from './use-font-gate';

// The tenant's brand is read on the first render, before app/_layout.tsx's async boot configures the client.
// Configuring it here first is idempotent (the boot adds its auth-failure handler) and lets that read reach
// the API.
configureMobileApiClient();

export const MobileProviders = ({
  children,
  openPlace,
}: {
  children: ReactNode;
  openPlace: (href: string) => void;
}) => {
  const fonts = useFontGate();
  const { brand, queries } = useTenantBrand();
  // The first screen mounts only with the tenant's brand applied and the fonts loaded (F2's font gate).
  const ready = brand !== null && fonts.status === 'ready';

  // Keyed by the brand: only a provider mounted after the update reads it, so nothing of the app mounts, or
  // shows the compiled brand, until the tenant's is applied.
  return (
    <TamaguiProvider key={brand ?? 'pending'} config={tamaguiConfig} defaultTheme="dark">
      <ThemeModeProvider>
        <ToastHost surface={GlassDeckSurface} />
        <AppProviders dehydratedState={queries} openPlace={openPlace}>
          {ready ? children : null}
          {ready ? null : (
            <YStack
              position="absolute"
              top={0}
              end={0}
              bottom={0}
              start={0}
              zIndex={1000}
              backgroundColor="canvas"
            >
              {brand === null ? (
                // Neutral until the brand is known: LoadingState's spinner is the brand colour.
                <YStack
                  flex={1}
                  alignItems="center"
                  justifyContent="center"
                  role="status"
                  aria-busy
                >
                  <Spinner size="large" color="$fgSecondary" aria-label="Loading…" />
                </YStack>
              ) : fonts.status === 'loading' ? (
                <LoadingState label="Loading…" />
              ) : (
                <ErrorState message="The app's fonts didn't load." retry={fonts.retry} />
              )}
            </YStack>
          )}
        </AppProviders>
      </ThemeModeProvider>
    </TamaguiProvider>
  );
};
