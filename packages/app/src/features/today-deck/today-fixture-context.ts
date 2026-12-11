import { createContext } from 'react';
import type { TodayFixture } from './today-fixtures';

/** The route's waiting shape: Today's own loading state, drawn from the first frame and never fetching (`loading.tsx`). */
export const TODAY_ROUTE_LOADING: TodayFixture = { kind: 'loading', instant: true };

/** Set by the dev-only fixture route (`today-fixture-frame.tsx`) or the route skeleton; null everywhere else: live data. */
export const TodayFixtureContext = createContext<TodayFixture | null>(null);
