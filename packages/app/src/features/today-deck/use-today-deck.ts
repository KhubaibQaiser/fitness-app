'use client';

import { useEffect, useMemo, useState } from 'react';
import { useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from '@gymos/platform';
import { useReducedMotion } from '@gymos/ui';
import { gdPageNoteBox } from '../../glass-deck/gd-page-note-box';
import { useGdContentStart } from '../../glass-deck/use-gd-sidebar-compact';
import { useHandoffDataHold } from '../handoff/use-handoff-data-hold';
import { isNetworkFailure } from '../home/today-queue';
import { useAppRouter } from '../shell/use-app-router';
import { useRoutePrefetch } from '../shell/use-route-prefetch';
import { parseTodayDeck } from './today-deck-data';
import { deckLayout } from './today-deck-layout';
import { actionHref, deckView } from './today-deck-queue';
import { useDeckState } from './use-deck-state';
import { useLoadPhase } from './use-load-phase';
import { useTodaySource } from './use-today-source';

const NO_COUNTS = { all: 0, overdue: 0, draft: 0, flag: 0 } as const;

/**
 * Everything the Glass Deck Today screen draws, from one `GET /v1/today`, checked at the boundary. The
 * screen renders this; motion lives in the parts' own hooks.
 */
export const useTodayDeck = () => {
  const router = useAppRouter();
  const today = useTodaySource();
  const { width, height } = useWindowDimensions();
  const safeBottom = useSafeAreaInsets().bottom;
  const layout = deckLayout(width, height, safeBottom, useGdContentStart());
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

  // Data that comes too late in the hand-off from sign-in waits for the skeleton to land (O200).
  const load = useLoadPhase(useHandoffDataHold(data !== null || badData), attempt);
  const state = useDeckState(load.phase === 'ready' ? data : null, reduced, today.startFilter);
  const deck = state.deck;
  // The queue, mode, counts and visible list change only with the deck, never on a frame or a timer.
  const view = useMemo(() => (deck === null ? null : deckView(deck)), [deck]);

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
  const queue = view?.queue ?? [];
  const top = queue[0] ?? null;
  const mode = view?.mode ?? null;
  const counts = view?.counts ?? NO_COUNTS;
  // The plan editor is a panel route: ready when the action draws, so the move's transition starts at the press (O400).
  useRoutePrefetch(top?.kind === 'draft' || top?.kind === 'blocked' ? top.href : null);

  return {
    layout,
    noteBox: gdPageNoteBox(layout.phone ? null : layout.pad.start, safeBottom),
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
    /** The visible clients (done ones too), or null before the deck is dealt. */
    visibleClients: view?.visible ?? null,
    counts: counting ? counts : NO_COUNTS,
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
