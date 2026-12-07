'use client';

import { createElement, useLayoutEffect, useRef } from 'react';
import type { HandoffTodayState } from '../handoff/handoff-spec';
import { handoffStore } from '../handoff/handoff-store';
import { useHandoff } from '../handoff/use-handoff';
import { TodayCardSkeleton } from './today-card-skeleton';
import type { DeckClient } from './today-deck-data';
import type { DeckLayout } from './today-deck-layout';
import { TodayHandoffFace } from './today-handoff-face';
import type { ViewHandle } from './today-view-handle';

/**
 * Today's part in the hand-off from sign-in (auth design.md 7.9, O200): the card slot to be measured, and
 * what the arriving panel shows, the top card's face or the card's skeleton. `flying` is true while the
 * panel travels: the slot then draws neither the top card nor the skeleton, which the panel is.
 */
export const useTodayHandoff = (now: {
  top: DeckClient | null;
  /** No card and none coming: the cleared day, a failed load, an empty filter. */
  none: boolean;
  layout: DeckLayout;
  reduced: boolean;
}) => {
  const phase = useHandoff().phase;
  const flying = phase === 'arriving' || phase === 'flying';
  const slot = useRef<ViewHandle>(null);
  const { top, none, layout, reduced } = now;
  const state: HandoffTodayState = none ? 'none' : top === null ? 'waiting' : 'card';
  useLayoutEffect(() => {
    if (!flying) return;
    const node = none ? null : (slot.current as unknown as HTMLElement | null);
    handoffStore.setToday({
      slot: node,
      state,
      face:
        top !== null
          ? createElement(TodayHandoffFace, {
              client: top,
              layout,
              height: node?.getBoundingClientRect().height ?? 0,
            })
          : state === 'waiting'
            ? createElement(TodayCardSkeleton, { pad: layout.cardPad, fading: false, reduced })
            : null,
    });
    // The layout is worked out again each render; its numbers follow the window's size.
  }, [flying, state, top, layout.width, layout.height, reduced]);
  return { slot, flying };
};
