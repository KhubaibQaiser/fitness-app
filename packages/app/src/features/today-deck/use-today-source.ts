'use client';

import { useContext, useEffect, useState } from 'react';
import { useToday } from '../../api';
import type { DeckFilter } from './today-deck-queue';
import { TodayFixtureContext } from './today-fixture-context';
import type { TodayFixture } from './today-fixtures';

/** What the deck reads from `GET /v1/today`, whether the live query or a dev fixture answers. */
export type TodaySource = {
  data: unknown;
  isError: boolean;
  error: unknown;
  fetchStatus: 'fetching' | 'paused' | 'idle';
  refetch: () => unknown;
  /** The filter the deck opens on (a fixture's; live data opens on its saved place). */
  startFilter: DeckFilter | null;
};

const STILL = () => undefined;

/** A fixture's answer at `step` (how many of its later answers have arrived), shaped as the query's. */
export const fixtureAnswer = (fixture: TodayFixture, step: number): TodaySource => {
  switch (fixture.kind) {
    case 'loading':
      return {
        data: undefined,
        isError: false,
        error: null,
        fetchStatus: 'fetching',
        refetch: STILL,
        startFilter: null,
      };
    case 'error':
      return {
        data: undefined,
        isError: true,
        // The shapes `isNetworkFailure` tells apart: a lost connection, or a server fault.
        error: fixture.network
          ? new TypeError('Failed to fetch')
          : new Error('fixture: server fault'),
        fetchStatus: 'idle',
        refetch: STILL,
        startFilter: null,
      };
    case 'data': {
      const at = fixture.steps[Math.min(step, fixture.steps.length - 1)];
      if (at === undefined) throw new Error('Today fixture: a data fixture has no answer');
      return {
        data: at.raw,
        isError: fixture.offline,
        error: fixture.offline ? new TypeError('Failed to fetch') : null,
        fetchStatus: 'idle',
        refetch: STILL,
        startFilter: fixture.filter,
      };
    }
    default: {
      const never: never = fixture;
      throw new Error(`Today fixture: unknown kind ${JSON.stringify(never)}`);
    }
  }
};

/**
 * Today's data: the live query, or the dev fixture the fixture route set. With a fixture the query is off
 * (never fetches, so no sign-in is needed) and the fixture's later answers arrive on their timers.
 */
export const useTodaySource = (): TodaySource => {
  const fixture = useContext(TodayFixtureContext);
  const live = useToday(undefined, fixture === null);
  const [step, setStep] = useState(0);
  useEffect(() => {
    if (fixture?.kind !== 'data') return undefined;
    const timers = fixture.steps.map((s, i) => setTimeout(() => setStep(i), s.afterMs));
    return () => timers.forEach(clearTimeout);
  }, [fixture]);
  if (fixture !== null) return fixtureAnswer(fixture, step);
  return {
    data: live.data,
    isError: live.isError,
    error: live.error,
    fetchStatus: live.fetchStatus,
    refetch: live.refetch,
    startFilter: null,
  };
};
