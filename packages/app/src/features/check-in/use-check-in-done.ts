'use client';

import { useSearchParams } from 'solito/navigation';
import { useBackOr } from '../../lib/use-back-navigation';
import { useAppRouter } from '../shell/use-app-router';

/**
 * Web build: where the check-in's Done and Cancel go. `from` is a fixed word, never a destination:
 * only a single `from=today` counts, and it lands on the constant `/` (ruling O162). Anything else
 * is "no origin": Done replaces with the client's page and Cancel goes back, or there on a page opened from a link.
 * Native build: `use-check-in-done.native.ts`.
 */
export const useCheckInDone = (clientId: string) => {
  const router = useAppRouter();
  const cancel = useBackOr(`/clients/${clientId}`);
  const from = useSearchParams<{ from: string }>()?.getAll('from');
  if (from?.length === 1 && from[0] === 'today') {
    const toToday = () => router.replace('/');
    return { done: toToday, cancel: toToday };
  }
  return { done: () => router.replace(`/clients/${clientId}`), cancel };
};
