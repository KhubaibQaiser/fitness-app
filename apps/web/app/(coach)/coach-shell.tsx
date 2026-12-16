'use client';

import { Suspense, type ReactNode } from 'react';
import { AppShell } from '@gymos/app/features/shell/app-shell';
import { AppErrorBoundary } from '@gymos/ui';
import { DockPrefetch } from './dock-prefetch';

export const CoachShell = ({ children }: { children: ReactNode }) => (
  <>
    {/* A pathname read: under Suspense so a `[clientId]` route keeps the shell in its static HTML (ADR-0028 W4). */}
    <Suspense fallback={null}>
      <DockPrefetch />
    </Suspense>
    <AppErrorBoundary>
      <AppShell>{children}</AppShell>
    </AppErrorBoundary>
  </>
);
