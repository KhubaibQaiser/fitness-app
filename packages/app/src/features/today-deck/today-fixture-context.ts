import { createContext } from 'react';
import type { TodayFixture } from './today-fixtures';

/** Set only by the dev-only fixture route (`today-fixture-frame.tsx`); null everywhere else: live data. */
/** The route's waiting shape: Today's own loading state, drawn from the first frame and never fetching (`loading.tsx`). */
export const TODAY_ROUTE_LOADING: TodayFixture = { kind: 'loading', instant: true };

export const TodayFixtureContext = createContext<TodayFixture | null>(null);
