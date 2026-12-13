'use client';

import { useParams } from 'solito/navigation';

/**
 * Web: the client a task screen is about, from the URL's `[clientId]` (the shell's chrome holds the route pattern,
 * ADR-0028 W4-shell); null off a task screen, off a client's routes and on intake.
 */
export const useRouteClientId = (task: boolean): string | null => {
  const { clientId } = useParams<{ clientId?: string }>();
  return task ? (clientId ?? null) : null;
};
