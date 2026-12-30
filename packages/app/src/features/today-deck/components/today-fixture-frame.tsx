'use client';

import type { ReactNode } from 'react';
import { TodayFixtureContext } from '../today-fixture-context';
import { useTodayFixture } from '../use-today-fixture';

/**
 * Dev only: Today drawn from a named fixture (`today-fixtures.ts`) instead of `GET /v1/today`, the same on web
 * (`/dev/today?fixture=…`) and native (`/dev/today?fixture=…` deep link). Throws in a production build.
 */
export const TodayFixtureFrame = ({ name, children }: { name: string; children: ReactNode }) => (
  <TodayFixtureContext.Provider value={useTodayFixture(name)}>
    {children}
  </TodayFixtureContext.Provider>
);
