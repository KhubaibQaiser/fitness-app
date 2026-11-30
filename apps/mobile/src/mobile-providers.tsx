'use client';

import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  Inter_800ExtraBold,
} from '@expo-google-fonts/inter';
import {
  RobotoMono_400Regular,
  RobotoMono_500Medium,
  RobotoMono_600SemiBold,
  RobotoMono_700Bold,
} from '@expo-google-fonts/roboto-mono';
import { useFonts } from 'expo-font';
import { type ReactNode } from 'react';
import { AppProviders } from '@gymos/app/provider';
import { useTenantBrand } from '@gymos/app/provider/use-tenant-brand';
import { ThemeModeProvider } from '@gymos/platform';
import { LoadingState, Spinner, tamaguiConfig, TamaguiProvider, YStack } from '@gymos/ui';
import { configureMobileApiClient } from './configure-mobile-api';

// The tenant's brand is read on the first render, before app/_layout.tsx's async boot configures the client.
// Configuring it here first is idempotent (the boot adds its auth-failure handler) and lets that read reach
// the API.
configureMobileApiClient();

export const MobileProviders = ({ children }: { children: ReactNode }) => {
  const [loaded] = useFonts({
    Inter: Inter_400Regular,
    'Inter-Medium': Inter_500Medium,
    'Inter-SemiBold': Inter_600SemiBold,
    'Inter-Bold': Inter_700Bold,
    'Inter-ExtraBold': Inter_800ExtraBold,
    RobotoMono: RobotoMono_400Regular,
    'RobotoMono-Medium': RobotoMono_500Medium,
    'RobotoMono-SemiBold': RobotoMono_600SemiBold,
    'RobotoMono-Bold': RobotoMono_700Bold,
  });
  const { brand, queries } = useTenantBrand();

  // Keyed by the brand: only a provider mounted after the update reads it, so nothing of the app mounts, or
  // shows the compiled brand, until the tenant's is applied.
  return (
    <TamaguiProvider key={brand ?? 'pending'} config={tamaguiConfig} defaultTheme="dark">
      <ThemeModeProvider>
        <AppProviders dehydratedState={queries}>
          {brand !== null ? children : null}
          {brand === null || !loaded ? (
            <YStack
              position="absolute"
              top={0}
              right={0}
              bottom={0}
              left={0}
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
              ) : (
                <LoadingState label="Loading…" />
              )}
            </YStack>
          ) : null}
        </AppProviders>
      </ThemeModeProvider>
    </TamaguiProvider>
  );
};
