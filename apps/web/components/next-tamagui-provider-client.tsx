'use client';

import { useServerInsertedHTML } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import { StyleSheet } from 'react-native';
import { TamaguiProvider } from 'tamagui';
import { ThemeModeProvider } from '@gymos/platform';
import { createThemeStyleFlush, tamaguiConfig } from '@gymos/ui';

const rnwStyleSheet = StyleSheet as unknown as {
  getSheet: () => { id: string; textContent: string };
};

type Props = {
  /** The tenant's validated #RRGGBB, from the server half. */
  brand: string;
  children: ReactNode;
};

/** Tamagui + react-native-web SSR style insertion (per the Tamagui Next guide; getSheet() is RNW's). */
export const NextTamaguiClientProvider = (props: Props) => {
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
  // The root theme draws no element (`addThemeClassName: 'html'`): it puts its class on <html>, where the head
  // script already set the stored mode, and keeps it in step after hydration (ADR-0028 W1a).
  return (
    <ThemeModeProvider>
      {(mode) => (
        <TamaguiProvider config={tamaguiConfig} defaultTheme={mode} disableInjectCSS>
          {props.children}
        </TamaguiProvider>
      )}
    </ThemeModeProvider>
  );
};
