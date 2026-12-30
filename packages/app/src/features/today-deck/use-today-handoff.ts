'use client';

import { createElement, useEffect, useEffectEvent, useLayoutEffect, useRef } from 'react';
import { handoffTodayLine, type HandoffTodayState } from '../handoff/handoff-spec';
import { handoffStore } from '../handoff/handoff-store';
import { useHandoff } from '../handoff/use-handoff';
import { TodayCardSkeleton } from './components/today-card/components/today-card-skeleton';
import { TodayHandoffFace } from './components/today-handoff-face';
import type { DeckClient } from './today-deck-data';
import type { DeckLayout } from './today-deck-layout';
import type { ViewHandle } from './today-view-handle';

/**
 * Today's part in the hand-off from sign-in (auth design.md 7.9, O200): the card slot to be measured, and
 * what the arriving panel shows, the top card's face or the card's skeleton. While the panel travels the slot
 * draws neither the top card nor the skeleton, which the panel is (`hidesSlot`), until it is too late for
 * the data: then Today's skeleton is drawn under the panel.
 */
export const useTodayHandoff = (now: {
  top: DeckClient | null;
  /** No card and none coming: the cleared day, a failed load, an empty filter. */
  none: boolean;
  layout: DeckLayout;
  reduced: boolean;
  /** How many clients need the coach, for Today's line. */
  clients: number;
  /** Today's own live region. */
  announce: (text: string) => void;
}) => {
  const h = useHandoff();
  const phase = h.phase;
  const flying = phase === 'arriving' || phase === 'flying';
  const slot = useRef<ViewHandle>(null);
  const stage = useRef<ViewHandle>(null);
  // Too late to become the card (the hand-off says when): the slot then draws Today's skeleton, under the panel.
  const late = h.late;
  const { top, none, layout, reduced, clients, announce } = now;
  // Today's line (auth design.md 7.9): the auth screen's live region says it while the panel travels; when
  // the data comes only after the landing, Today's own region does.
  const line = top === null ? null : handoffTodayLine(clients);
  const covered = useRef(false);
  const spoken = useRef(false);
  const sayLateReport = useEffectEvent(announce);
  useEffect(
    function announceLateHandoffReport() {
      if (flying) covered.current = true;
      if (line === null || spoken.current || !covered.current) return;
      spoken.current = true;
      if (!flying) sayLateReport(line);
      // Once per hand-off; while flying the line goes out with Today's report below.
    },
    [line, flying],
  );
  const state: HandoffTodayState = none ? 'none' : top === null ? 'waiting' : 'card';
  const reportToday = useEffectEvent(() => {
    const measured = slot.current;
    const node = !none && measured instanceof HTMLElement ? measured : null;
    handoffStore.setToday({
      slot: node,
      stage: stage.current,
      state,
      line,
      face:
        top !== null
          ? createElement(TodayHandoffFace, {
              client: top,
              layout,
              height: node?.getBoundingClientRect().height ?? 0,
            })
          : state === 'waiting'
            ? createElement(TodayCardSkeleton, {
                bp: layout.bp,
                pad: layout.cardPad,
                fading: false,
                reduced,
                // The panel is the front card; the cards behind it are Today's own, in the slot (O235).
                backs: 0,
              })
            : null,
    });
  });
  // The layout is worked out again each render; its numbers follow the window's size.
  useLayoutEffect(
    function reportTodaySlotDuringHandoff() {
      if (flying) reportToday();
    },
    [flying, state, top, line, layout.width, layout.height, reduced],
  );
  return { slot, stage, hidesSlot: flying && !late };
};
