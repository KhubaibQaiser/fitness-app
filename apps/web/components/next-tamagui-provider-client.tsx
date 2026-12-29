'use client';

import type { ReactNode } from 'react';
import { TamaguiProvider } from 'tamagui';
import { ThemeModeProvider } from '@gymos/platform';
import { tamaguiConfig } from '@gymos/ui';
import { useWebStyleInsertion } from './use-web-style-insertion';
import { WebToastHost } from './web-toast-host';

type Props = {
  children: ReactNode;
};

/** Tamagui + react-native-web SSR style insertion (per the Tamagui Next guide; getSheet() is RNW's). */
export const NextTamaguiClientProvider = (props: Props) => {
  useWebStyleInsertion();
  // The root theme draws no element (`addThemeClassName: 'html'`): it puts its class on <html>, where the head
  // script already set the stored mode, and keeps it in step after hydration (ADR-0028 W1a).
  return (
    <ThemeModeProvider>
      {(mode) => (
        <TamaguiProvider config={tamaguiConfig} defaultTheme={mode} disableInjectCSS>
          {props.children}
          <WebToastHost />
        </TamaguiProvider>
      )}
    </ThemeModeProvider>
  );
};
