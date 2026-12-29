// One import per weight: the package's index pulls all 18 Inter files into the native bundle.
import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_500Medium } from '@expo-google-fonts/inter/500Medium';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { Inter_700Bold } from '@expo-google-fonts/inter/700Bold';
import { Inter_800ExtraBold } from '@expo-google-fonts/inter/800ExtraBold';
import { NotoNaskhArabic_400Regular } from '@expo-google-fonts/noto-naskh-arabic/400Regular';
import { NotoNaskhArabic_600SemiBold } from '@expo-google-fonts/noto-naskh-arabic/600SemiBold';
import { NotoNastaliqUrdu_400Regular } from '@expo-google-fonts/noto-nastaliq-urdu/400Regular';
import { NotoNastaliqUrdu_600SemiBold } from '@expo-google-fonts/noto-nastaliq-urdu/600SemiBold';
import { Onest_400Regular } from '@expo-google-fonts/onest/400Regular';
import { Onest_500Medium } from '@expo-google-fonts/onest/500Medium';
import { Onest_600SemiBold } from '@expo-google-fonts/onest/600SemiBold';
import { Onest_700Bold } from '@expo-google-fonts/onest/700Bold';
import { SchibstedGrotesk_500Medium } from '@expo-google-fonts/schibsted-grotesk/500Medium';
import { SchibstedGrotesk_600SemiBold } from '@expo-google-fonts/schibsted-grotesk/600SemiBold';
import { SchibstedGrotesk_700Bold } from '@expo-google-fonts/schibsted-grotesk/700Bold';
import { loadAsync } from 'expo-font';
import { useCallback, useEffect, useState } from 'react';
// The fonts entry, not the whole kit: app/_layout.tsx imports this file for the splash.
import { DISPLAY_FONT_ASSETS } from '@gymos/ui/fonts';

// The face names packages/ui/src/fonts uses on native: Inter, and Archivo for display. Roboto Mono is
// retired (T8).
const LATIN_FONTS = {
  Inter: Inter_400Regular,
  'Inter-Medium': Inter_500Medium,
  'Inter-SemiBold': Inter_600SemiBold,
  'Inter-Bold': Inter_700Bold,
  'Inter-ExtraBold': Inter_800ExtraBold,
  ...DISPLAY_FONT_ASSETS,
  // Glass Deck (O210), beside the faces above, named as packages/ui/src/glass-deck/font-family.native.ts
  // names them. There is no 650 cut: O217 draws it at 600 or 700, so both load and the switch is one value.
  Onest_400Regular,
  Onest_500Medium,
  Onest_600SemiBold,
  Onest_700Bold,
  SchibstedGrotesk_500Medium,
  SchibstedGrotesk_600SemiBold,
  SchibstedGrotesk_700Bold,
};

// Urdu reading (Nastaliq) and dense UI (Naskh), weights 400 and 600 (tokens.md §10).
const URDU_FONTS = {
  NotoNastaliqUrdu: NotoNastaliqUrdu_400Regular,
  'NotoNastaliqUrdu-SemiBold': NotoNastaliqUrdu_600SemiBold,
  NotoNaskhArabic: NotoNaskhArabic_400Regular,
  'NotoNaskhArabic-SemiBold': NotoNaskhArabic_600SemiBold,
};

/** The faces a locale needs: the Urdu ones load on demand, only for the Urdu locale. */
export const fontsFor = (locale: string): Record<string, number> =>
  /^ur(-|$)/i.test(locale) ? { ...LATIN_FONTS, ...URDU_FONTS } : LATIN_FONTS;

export type FontStatus = 'loading' | 'ready' | 'failed';

/** A font load still pending after this long counts as failed (no endless spinner): 10 seconds. */
export const FONT_LOAD_TIMEOUT_MS = 10_000;

// The gate's latest status, for the splash screen in app/_layout.tsx (one gate per app).
let latest: FontStatus = 'loading';
const waiting = new Set<() => void>();
const publish = (status: FontStatus) => {
  latest = status;
  if (status === 'loading') return;
  for (const resolve of waiting) resolve();
  waiting.clear();
};

/**
 * Resolves true once the font gate has loaded, failed or timed out, so the splash never waits forever.
 * Typed boolean so app/_layout.tsx can await it inside the splash condition.
 */
export const fontsSettled = (): Promise<boolean> =>
  latest === 'loading'
    ? new Promise<boolean>((resolve) => waiting.add(() => resolve(true)))
    : Promise.resolve(true);

/**
 * Font gate (N8): loads the locale's faces before the first screen mounts, so it never renders in the
 * system font. A failure or a timeout is never silent: it is logged with its cause, and the status lets
 * the screen say so. en-PK is the app's one locale today; an Urdu locale passes ur-PK.
 */
export const useFontGate = (locale = 'en-PK'): { status: FontStatus; retry: () => void } => {
  const [status, setStatus] = useState<FontStatus>('loading');
  const [attempt, setAttempt] = useState(0);

  useEffect(
    function loadLocaleFonts() {
      let live = true;
      let done = false;
      publish('loading');
      const finish = (next: FontStatus) => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        publish(next);
        if (live) setStatus(next);
      };
      const timer = setTimeout(() => {
        console.error('[fonts] loading the app fonts timed out', {
          locale,
          attempt,
          timeoutMs: FONT_LOAD_TIMEOUT_MS,
        });
        finish('failed');
      }, FONT_LOAD_TIMEOUT_MS);
      loadAsync(fontsFor(locale)).then(
        () => {
          finish('ready');
        },
        (error: unknown) => {
          console.error('[fonts] loading the app fonts failed', { locale, attempt, error });
          finish('failed');
        },
      );
      return () => {
        live = false;
        clearTimeout(timer);
      };
    },
    [locale, attempt],
  );

  const retry = useCallback(() => {
    setStatus('loading');
    setAttempt((n) => n + 1);
  }, []);

  return { status, retry };
};
