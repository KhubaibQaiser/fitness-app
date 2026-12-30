'use client';

import { useRouter } from 'next/navigation';
import { Suspense, useCallback, type ReactNode } from 'react';
import { AppShell } from '@gymos/app/features/shell/app-shell';
import {
  RouterPrefetchContext,
  type PrefetchOptions,
} from '@gymos/app/features/shell/router-prefetch-context';
import { AppErrorBoundary } from '@gymos/ui';
import { reportWebError } from '../../lib/posthog-web/posthog-web';
import { DockPrefetch } from './dock-prefetch';

// The docs give `{ onInvalidate }` alone (use-router, since 15.4); the typings still ask for an internal `kind`.
type Options = Parameters<ReturnType<typeof useRouter>['prefetch']>[1];

export const CoachShell = ({ children }: { children: ReactNode }) => {
  const router = useRouter();
  // Next's prefetch for `useRoutePrefetch`: a button that moves to another route prefetches it when it draws, as a link would.
  const prefetch = useCallback(
    (href: string, options?: PrefetchOptions) => router.prefetch(href, options as Options),
    [router],
  );
  return (
    <RouterPrefetchContext value={prefetch}>
      {/* A pathname read: under Suspense so a `[clientId]` route keeps the shell in its static HTML (ADR-0028 W4). */}
      <Suspense fallback={null}>
        <DockPrefetch />
      </Suspense>
      <AppErrorBoundary onError={reportWebError}>
        <AppShell>{children}</AppShell>
      </AppErrorBoundary>
    </RouterPrefetchContext>
  );
};
