'use client';

import type { RosterRow } from '@gymos/contracts';
import { GLASS_DECK_COLORS, useGlassDeckMode } from '@gymos/ui';
import { useClientProgress } from '../../api';
import { clientsCardView } from './clients-card-copy';
import { clientsWeights } from './clients-card-data';

/**
 * One client's card (design.md 5.5 to 5.7): its words from the roster row, and its weigh-ins from the client's
 * progress series (ruled O200), asked for as soon as the card shows the client.
 */
export const useClientsCard = (row: RosterRow, today: string) => {
  const progress = useClientProgress(row.id);
  const weights = progress.data === undefined ? undefined : clientsWeights(progress.data);
  return {
    c: GLASS_DECK_COLORS[useGlassDeckMode()],
    view: clientsCardView(row, today, weights),
    weights,
    /** The series could not be read: the chart's place says so and offers the read again. */
    failed: progress.isError,
    retry: () => void progress.refetch(),
  };
};
