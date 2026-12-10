import type { ProgressSeries } from '@gymos/contracts';
import { CLIENTS_PAGE_ROWS, type ClientsPages } from './clients-pages';

const CHART_POINTS = 8;

/** The card's weigh-ins (5.6, ruled O200): the last 8 weights of the client's progress series, oldest first. */
export const clientsWeights = (series: ProgressSeries): number[] =>
  series.events
    .flatMap((e) => (e.kind === 'VITALS' && e.weightKg !== null ? [e.weightKg] : []))
    .slice(-CHART_POINTS);

/** Where a client is in the pages that have arrived, or null: the selection keeps to a client still in the list (7.4). */
export const clientsIndexOf = (pages: ClientsPages, id: string | null): number | null => {
  if (id === null) return null;
  for (const [page, rows] of pages) {
    const at = rows.findIndex((row) => row?.id === id);
    if (at !== -1) return page * CLIENTS_PAGE_ROWS + at;
  }
  return null;
};
