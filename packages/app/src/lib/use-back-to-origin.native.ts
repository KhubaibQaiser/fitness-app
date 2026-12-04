'use client';

// Solito's own route hook: the React Navigation route that expo-router provides, read directly
// because Solito's useSearchParams builds a URLSearchParams that can throw on a repeated param.
import { useRoute } from 'solito/build/params/use-route';
import { useRouter } from 'solito/navigation';
import { useBackOr } from './use-back-navigation';

type Route = { params?: { from?: unknown } };

/**
 * Native build: the way out of a screen that may have been started from Today (rulings O162, O169).
 * `from` is a fixed word, never a destination: only the exact string `today` counts, and the exit
 * is then "back, then the constant `/`". Anything else is "no origin": exactly `useBackOr(parentHref)`.
 * Web build: `use-back-to-origin.ts`.
 */
export const useBackToOrigin = (parentHref: string) => {
  const router = useRouter();
  const goBack = useBackOr(parentHref);
  const route = useRoute() as Route | undefined;
  if (route?.params?.from !== 'today') return goBack;
  return () => {
    goBack();
    // The mobile app routes Solito's push to Expo Router's `router.navigate`. Back and this
    // navigate are queued on Expo Router's one routing queue and drain in that order.
    router.push('/');
  };
};
