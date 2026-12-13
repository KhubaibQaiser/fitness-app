'use client';

import { type ReactNode } from 'react';
import { AppShell } from '@gymos/app/features/shell/app-shell';
import { GateGuard } from '@gymos/app/features/shell/gate-guard';
import { AppErrorBoundary } from '@gymos/ui';
import { useDockPrefetch } from './use-dock-prefetch';

// `chrome`: the `@chrome` slot, which names the route pattern the shell draws from (ADR-0028 W4-shell).
export const CoachShell = ({ chrome, children }: { chrome: ReactNode; children: ReactNode }) => {
  useDockPrefetch();
  return (
    <GateGuard>
      <AppErrorBoundary>
        <AppShell chrome={chrome}>{children}</AppShell>
      </AppErrorBoundary>
    </GateGuard>
  );
};
