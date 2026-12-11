'use client';

import { RouteSkeleton } from '../shell/route-skeleton';
import { TodayDeckScreen } from './today-deck-screen';
import { TODAY_ROUTE_LOADING, TodayFixtureContext } from './today-fixture-context';

/**
 * Today's `loading.tsx`: the screen itself in its own loading state (design.md 4.1), so the frame, the title,
 * the tabs, the queue and the card's box are the loaded screen's, from the same code. It never fetches.
 */
export const TodayRouteSkeleton = () => (
  <RouteSkeleton>
    <TodayFixtureContext.Provider value={TODAY_ROUTE_LOADING}>
      <TodayDeckScreen />
    </TodayFixtureContext.Provider>
  </RouteSkeleton>
);
