'use client';

import { useServerInsertedHTML } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import { StyleSheet } from 'react-native';
import { TamaguiProvider } from 'tamagui';
import { ThemeModeProvider, type ThemeMode } from '@gymos/platform';
import { createThemeStyleFlush, tamaguiConfig } from '@gymos/ui';

const rnwStyleSheet = StyleSheet as unknown as {
  getSheet: () => { id: string; textContent: string };
};

type Props = {
  /** The tenant's validated #RRGGBB, from the server half. */
  brand: string;
  children: ReactNode;
  initialTheme?: ThemeMode | undefined;
  systemScheme?: ThemeMode | undefined;
};

/** Tamagui + react-native-web SSR style insertion (per the Tamagui Next guide; getSheet() is RNW's). */
export const NextTamaguiClientProvider = (props: Props) => {
  const { children, initialTheme, systemScheme } = props;
  // The theme CSS and the tenant's brand go in once per request, on the first flush.
  const [flushThemeStyles] = useState(() => createThemeStyleFlush(props.brand));
  useServerInsertedHTML(() => {
    const sheet = rnwStyleSheet.getSheet();
    return (
      <>
        <style dangerouslySetInnerHTML={{ __html: sheet.textContent }} id={sheet.id} />
        {flushThemeStyles()}
      </>
    );
  });
  const mode = initialTheme ?? systemScheme ?? 'light';

  return (
    <TamaguiProvider config={tamaguiConfig} defaultTheme={mode} disableInjectCSS>
      <ThemeModeProvider initialMode={initialTheme} systemScheme={systemScheme}>
        {children}
      </ThemeModeProvider>
    </TamaguiProvider>
  );
};
