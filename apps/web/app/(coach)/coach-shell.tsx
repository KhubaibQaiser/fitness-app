'use client';

import { type ReactNode } from 'react';
import { AppShell } from '@gymos/app/features/shell/app-shell';
import { AppErrorBoundary } from '@gymos/ui';
import { useDockPrefetch } from './use-dock-prefetch';

export const CoachShell = ({ children }: { children: ReactNode }) => {
  useDockPrefetch();
  return (
    <AppErrorBoundary>
      <AppShell>{children}</AppShell>
    </AppErrorBoundary>
  );
};
