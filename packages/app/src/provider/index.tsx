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
import { shouldRetryQuery } from './retry-query';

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
            retry: shouldRetryQuery,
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
