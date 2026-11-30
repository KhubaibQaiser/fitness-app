'use client';

import { type ReactNode } from 'react';
import { AppProviders } from '@gymos/app/provider';
import { ThemeModeProvider } from '@gymos/platform';
import { ErrorState, LoadingState, tamaguiConfig, TamaguiProvider, YStack } from '@gymos/ui';
import { useFontGate } from './use-font-gate';

export const MobileProviders = ({ children }: { children: ReactNode }) => {
  const fonts = useFontGate();

  return (
    <TamaguiProvider config={tamaguiConfig} defaultTheme="dark">
      <ThemeModeProvider>
        <AppProviders>
          {fonts.status === 'ready' ? (
            children
          ) : (
            <YStack flex={1} backgroundColor="canvas">
              {fonts.status === 'loading' ? (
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
