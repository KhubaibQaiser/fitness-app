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

/**
 * Which wells the card draws and what is in them (design.md 3.7). A dropped well (the height's drops) is
 * hidden; a well that is not dropped stays, empty, and says so in one line. Weigh-ins are never hidden.
 */
export const todayWellsState = (client: DeckClient, drops: WellDrops | undefined) => {
  const rows = drops?.fourthWeighIn ? client.weighIns.slice(0, 3) : client.weighIns;
  const notes = drops?.notes
    ? []
    : drops?.secondNote
      ? client.earlierNotes.slice(0, 1)
      : client.earlierNotes;
  return {
    rows,
    notes,
    plan: client.plan,
    showNotes: !drops?.notes,
    showPlan: !drops?.plan,
    rowsEmpty: rows.length === 0,
    notesEmpty: notes.length === 0,
    planEmpty: client.plan === null,
  };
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
  ...todayWellsState(client, drops),
  text: gdText('caption', bp),
  small: gdText('smallLabel', 'phone'),
});
