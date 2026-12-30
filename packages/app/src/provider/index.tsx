'use client';

import {
  HydrationBoundary,
  QueryClient,
  QueryClientProvider,
  type DehydratedState,
} from '@tanstack/react-query';
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { useSignOutSync } from '../features/auth/use-sign-out-sync';
import { clearKeptValues } from '../features/shell/kept-values';
import { getSessionPresence, subscribeSessionPresence } from '../features/shell/session-presence';
import { createReadCache } from '../lib/refused-reads';
import { createFailedSaves } from './failed-saves';
import { shouldRetryQuery } from './retry-query';

/**
 * App-level providers (Tamagui's provider lives in the platform shell —
 * apps/web wraps it with the Next SSR insertion hook).
 */
export const AppProviders = ({
  children,
  dehydratedState,
  openPlace,
}: {
  children: ReactNode;
  dehydratedState?: DehydratedState | undefined;
  openPlace: (href: string) => void;
}) => {
  const open = useRef(openPlace);
  useLayoutEffect(
    function syncFailedSaveNavigation() {
      open.current = openPlace;
    },
    [openPlace],
  );
  const [failedSaves] = useState(() => createFailedSaves((href) => open.current(href)));
  const [queryClient] = useState(
    () =>
      new QueryClient({
        queryCache: createReadCache(),
        mutationCache: failedSaves.mutationCache,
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
        if (getSessionPresence()) return;
        queryClient.clear();
        failedSaves.clear();
        clearKeptValues();
      }),
    [queryClient, failedSaves],
  );
  useSignOutSync();

  return (
    <QueryClientProvider client={queryClient}>
      <HydrationBoundary state={dehydratedState}>{children}</HydrationBoundary>
    </QueryClientProvider>
  );
};
