'use client';

import {
  HydrationBoundary,
  QueryClient,
  QueryClientProvider,
  type DehydratedState,
} from '@tanstack/react-query';
import { useEffect, useState, type ReactNode } from 'react';
import { useSignOutSync } from '../features/auth/use-sign-out-sync';
import { getSessionPresence, subscribeSessionPresence } from '../features/shell/session-presence';

/**
 * App-level providers (Tamagui's provider lives in the platform shell —
 * apps/web wraps it with the Next SSR insertion hook).
 */
export const AppProviders = ({
  children,
  dehydratedState,
}: {
  children: ReactNode;
  dehydratedState?: DehydratedState | undefined;
}) => {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 15_000,
            retry: (failureCount, error) => {
              // Never retry gate/authz failures — redirect handles those — nor a request the API rejected as
              // invalid (422, e.g. a malformed id): the same request gets the same answer (ADR-0028 O365).
              const status = (error as { status?: number }).status;
              if (status === 401 || status === 403 || status === 404 || status === 422)
                return false;
              return failureCount < 2;
            },
          },
        },
      }),
  );

  useEffect(
    () =>
      subscribeSessionPresence(() => {
        if (!getSessionPresence()) queryClient.clear();
      }),
    [queryClient],
  );
  useSignOutSync();

  return (
    <QueryClientProvider client={queryClient}>
      <HydrationBoundary state={dehydratedState}>{children}</HydrationBoundary>
    </QueryClientProvider>
  );
};
