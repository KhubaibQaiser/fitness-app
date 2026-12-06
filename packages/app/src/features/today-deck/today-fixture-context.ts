import { createContext } from 'react';
import type { TodayFixture } from './today-fixtures';

/** Set only by the dev-only fixture route (`today-fixture-frame.tsx`); null everywhere else: live data. */
export const TodayFixtureContext = createContext<TodayFixture | null>(null);
