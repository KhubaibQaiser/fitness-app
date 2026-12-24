'use client';

import { useServerInsertedHTML } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import { StyleSheet } from 'react-native';
import { TamaguiProvider } from 'tamagui';
import { GlassDeckSurface, ThemeModeProvider } from '@gymos/platform';
import { createThemeStyleFlush, tamaguiConfig, ToastHost } from '@gymos/ui';

const rnwStyleSheet = StyleSheet as unknown as {
  getSheet: () => { id: string; textContent: string };
};

type Props = {
  children: ReactNode;
};

/** Tamagui + react-native-web SSR style insertion (per the Tamagui Next guide; getSheet() is RNW's). */
export const NextTamaguiClientProvider = (props: Props) => {
  // The theme CSS goes in once per request, on the first flush.
  const [flushThemeStyles] = useState(createThemeStyleFlush);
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
          <ToastHost surface={GlassDeckSurface} />
        </TamaguiProvider>
      )}
    </ThemeModeProvider>
  );
};
