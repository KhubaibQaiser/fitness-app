'use client';

import type { ReactNode } from 'react';
import { HandoffGate } from '@gymos/app/features/handoff/handoff-gate';
import { TodayDeckScreen } from '@gymos/app/features/today-deck/today-deck-screen';

// Like Clients, Today is drawn by its segment's layout, not by its page: a layout renders as soon as the router
// commits, from the React Query cache, so a return to Today shows its cards at once and refetches behind them
// (the provider's 15 s `staleTime`; shared design.md 9.57). The Glass Deck Today owns the viewport; the native app
// draws its own twin, TodayNativeScreen.
const Layout = ({ children }: { children: ReactNode }) => (
  <>
    {children}
    <HandoffGate>
      <TodayDeckScreen />
    </HandoffGate>
  </>
);

export default Layout;
