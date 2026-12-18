'use client';

import { useRouter } from 'next/navigation';
import { Suspense, useCallback, type ReactNode } from 'react';
import { AppShell } from '@gymos/app/features/shell/app-shell';
import { RouterPrefetchContext } from '@gymos/app/features/shell/router-prefetch-context';
import { AppErrorBoundary } from '@gymos/ui';
import { DockPrefetch } from './dock-prefetch';

export const CoachShell = ({ children }: { children: ReactNode }) => {
  const router = useRouter();
  // Next's prefetch for `useRoutePrefetch`: a button that moves to another route prefetches it when it draws, as a link would.
  const prefetch = useCallback((href: string) => router.prefetch(href), [router]);
  return (
    <RouterPrefetchContext value={prefetch}>
      {/* A pathname read: under Suspense so a `[clientId]` route keeps the shell in its static HTML (ADR-0028 W4). */}
      <Suspense fallback={null}>
        <DockPrefetch />
      </Suspense>
      <AppErrorBoundary>
        <AppShell>{children}</AppShell>
      </AppErrorBoundary>
    </RouterPrefetchContext>
  );
};
