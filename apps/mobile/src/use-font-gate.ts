import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  Inter_800ExtraBold,
} from '@expo-google-fonts/inter';
import { loadAsync } from 'expo-font';
import { useCallback, useEffect, useState } from 'react';

// The face names packages/ui/src/fonts uses on native. Roboto Mono is retired (T8).
const FONTS = {
  Inter: Inter_400Regular,
  'Inter-Medium': Inter_500Medium,
  'Inter-SemiBold': Inter_600SemiBold,
  'Inter-Bold': Inter_700Bold,
  'Inter-ExtraBold': Inter_800ExtraBold,
};

export type FontStatus = 'loading' | 'ready' | 'failed';

/**
 * Font gate (N8): loads Inter before the first screen mounts, so it never renders in the system font.
 * A failure is never silent: it is logged with its cause, and the status lets the screen say so.
 */
export const useFontGate = (): { status: FontStatus; retry: () => void } => {
  const [status, setStatus] = useState<FontStatus>('loading');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let live = true;
    loadAsync(FONTS).then(
      () => {
        if (live) setStatus('ready');
      },
      (error: unknown) => {
        console.error('[fonts] loading Inter failed', { attempt, error });
        if (live) setStatus('failed');
      },
    );
    return () => {
      live = false;
    };
  }, [attempt]);

  const retry = useCallback(() => {
    setStatus('loading');
    setAttempt((n) => n + 1);
  }, []);

  return { status, retry };
};
