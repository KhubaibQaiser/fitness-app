'use client';

import { useEffect, useMemo, useState } from 'react';
import { useWindowDimensions } from 'react-native';
import { useRouter } from 'solito/navigation';
import { useSafeAreaInsets } from '@gymos/platform';
import { useReducedMotion } from '@gymos/ui';
import { useToday } from '../../api';
import { isNetworkFailure } from '../home/today-queue';
import { parseTodayDeck } from './today-deck-data';
import { deckLayout } from './today-deck-layout';
import { actionHref, deckCounts, deckMode, deckQueue } from './today-deck-queue';
import { useDeckState } from './use-deck-state';
import { useLoadPhase } from './use-load-phase';

/**
 * Everything the Glass Deck Today screen draws, from one `GET /v1/today`, checked at the boundary. The
 * screen renders this; motion lives in the parts' own hooks.
 */
export const useTodayDeck = () => {
  const router = useRouter();
  const today = useToday();
  const { width, height } = useWindowDimensions();
  const layout = deckLayout(width, height, useSafeAreaInsets().bottom);
  const reduced = useReducedMotion();
  const [attempt, setAttempt] = useState(0);

  const parsed = useMemo(
    () => (today.data === undefined ? null : parseTodayDeck(today.data, new Date())),
    [today.data],
  );
  useEffect(() => {
    if (parsed !== null && !parsed.ok)
      console.error('[today] GET /v1/today did not match the deck', {
        issues: parsed.error.issues.slice(0, 5),
      });
  }, [parsed]);
  const data = parsed?.ok ? parsed.data : null;
  const badData = parsed !== null && !parsed.ok;

  const load = useLoadPhase(data !== null || badData, attempt);
  const state = useDeckState(load.phase === 'ready' ? data : null, reduced);
  const deck = state.deck;

  // On data the counts start at 0 and roll up, the arc draws from 0 (5.1): one frame at 0, then the values.
  const [rolled, setRolled] = useState(0);
  useEffect(() => {
    if (state.entrance === 0) return undefined;
    const raf = requestAnimationFrame(() => setRolled(state.entrance));
    return () => cancelAnimationFrame(raf);
  }, [state.entrance]);
  const counting = rolled === state.entrance && state.entrance > 0;

  const failed =
    badData || load.phase === 'timedOut' || (today.isError && today.data === undefined);
  const queue = deck === null ? [] : deckQueue(deck);
  const top = queue[0] ?? null;
  const mode = deck === null ? null : deckMode(deck);
  const counts = deck === null ? { all: 0, overdue: 0, draft: 0, flag: 0 } : deckCounts(deck);

  return {
    layout,
    reduced,
    failed,
    // A server fault reads differently from a lost connection (4.7).
    networkFailure: !badData && isNetworkFailure(today.error),
    retry: () => {
      setAttempt((a) => a + 1);
      void today.refetch();
    },
    loading: deck === null && !failed,
    skeleton: (load.phase === 'skeleton' || load.fading) && !failed,
    skeletonFading: load.fading,
    offline: deck !== null && (today.isError || today.fetchStatus === 'paused'),
    queue,
    top,
    mode,
    counts: counting ? counts : { all: 0, overdue: 0, draft: 0, flag: 0 },
    counting,
    shownDone: counting ? (state.week?.done ?? 0) : 0,
    nextDueOn: data?.nextDueOn ?? null,
    ...state,
    act: () => {
      if (top === null || state.busy) return;
      router.push(actionHref(top, queue));
    },
    open: (href: string) => router.push(href),
  };
};

export type TodayDeckModel = ReturnType<typeof useTodayDeck>;
