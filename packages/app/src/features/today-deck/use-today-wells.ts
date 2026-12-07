'use client';

import { GLASS_DECK_COLORS, useGlassDeckMode, type GdBreakpoint } from '@gymos/ui';
import { gdText } from '../../glass-deck/gd-text';
import type { DeckClient } from './today-deck-data';

export type WellDrops = {
  secondNote: boolean;
  fourthWeighIn: boolean;
  plan: boolean;
  notes: boolean;
};

/** What the wells draw (design.md 3.7): colours, the rows the card's height keeps, padding and text. */
export const useTodayWells = (
  client: DeckClient,
  bp: GdBreakpoint,
  back: boolean,
  drops: WellDrops | undefined,
) => ({
  c: GLASS_DECK_COLORS[useGlassDeckMode()],
  pad: back ? { paddingVertical: 12, paddingHorizontal: 16 } : { padding: 16 },
  rows: drops?.fourthWeighIn ? client.weighIns.slice(0, 3) : client.weighIns,
  notes: drops?.notes
    ? []
    : drops?.secondNote
      ? client.earlierNotes.slice(0, 1)
      : client.earlierNotes,
  plan: drops?.plan ? null : client.plan,
  text: gdText('caption', bp),
  small: gdText('smallLabel', 'phone'),
});
