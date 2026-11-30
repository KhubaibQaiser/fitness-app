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
import { loadAsync } from 'expo-font';
import { useCallback, useEffect, useState } from 'react';
import { DISPLAY_FONT_ASSETS } from '@gymos/ui';

// The face names packages/ui/src/fonts uses on native: Inter, and Archivo for display. Roboto Mono is
// retired (T8).
const LATIN_FONTS = {
  Inter: Inter_400Regular,
  'Inter-Medium': Inter_500Medium,
  'Inter-SemiBold': Inter_600SemiBold,
  'Inter-Bold': Inter_700Bold,
  'Inter-ExtraBold': Inter_800ExtraBold,
  ...DISPLAY_FONT_ASSETS,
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

/**
 * Font gate (N8): loads the locale's faces before the first screen mounts, so it never renders in the
 * system font. A failure is never silent: it is logged with its cause, and the status lets the screen
 * say so. en-PK is the app's one locale today; an Urdu locale passes ur-PK.
 */
export const useFontGate = (locale = 'en-PK'): { status: FontStatus; retry: () => void } => {
  const [status, setStatus] = useState<FontStatus>('loading');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let live = true;
    loadAsync(fontsFor(locale)).then(
      () => {
        if (live) setStatus('ready');
      },
      (error: unknown) => {
        console.error('[fonts] loading the app fonts failed', { locale, attempt, error });
        if (live) setStatus('failed');
      },
    );
    return () => {
      live = false;
    };
  }, [locale, attempt]);

  const retry = useCallback(() => {
    setStatus('loading');
    setAttempt((n) => n + 1);
  }, []);

  return { status, retry };
};
