'use client';

import { useBackToOrigin } from '../../lib/use-back-to-origin';

/**
 * Native build: where the check-in's Done and Cancel go. `from` is a fixed word, never a
 * destination: only the exact string `today` counts, and it lands on the constant `/` (ruling
 * O162). Anything else is "no origin": both go back, with the client's page as the fallback.
 * The header's Close takes the same exit through the same hook (ruling O169), so they can't drift.
 * Web build: `use-check-in-done.ts`.
 */
export const useCheckInDone = (clientId: string) => {
  const exit = useBackToOrigin(`/clients/${clientId}`);
  return { done: exit, cancel: exit };
};
