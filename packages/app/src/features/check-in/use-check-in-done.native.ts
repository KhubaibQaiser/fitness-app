'use client';

// Solito's own route hook: the React Navigation route that expo-router provides, read directly
// because Solito's useSearchParams builds a URLSearchParams that can throw on a repeated param.
import { useRoute } from 'solito/build/params/use-route';
import { useRouter } from 'solito/navigation';
import { useBackOr } from '../../lib/use-back-navigation';

type Route = { params?: { from?: unknown } };

/**
 * Native build: where the check-in's Done and Cancel go. `from` is a fixed word, never a
 * destination: only the exact string `today` counts, and it lands on the constant `/` (ruling
 * O162). Anything else is "no origin": both go back, with the client's page as the fallback.
 * Web build: `use-check-in-done.ts`.
 */
export const useCheckInDone = (clientId: string) => {
  const router = useRouter();
  const goBack = useBackOr(`/clients/${clientId}`);
  const route = useRoute() as Route | undefined;
  if (route?.params?.from !== 'today') return { done: goBack, cancel: goBack };
  const toToday = () => {
    goBack();
    // The mobile app routes Solito's push to Expo Router's `router.navigate`. Back and this
    // navigate are queued on Expo Router's one routing queue and drain in that order.
    router.push('/');
  };
  return { done: toToday, cancel: toToday };
};
