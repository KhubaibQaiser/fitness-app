import type { ProgressSeries } from '@gymos/contracts';
import type { GdWeighIn } from '@gymos/ui';
import { formatShortDate } from '../../lib/format/dates';
import { CLIENTS_PAGE_ROWS, type ClientsPages } from './clients-pages';

const CHART_POINTS = 8;

/**
 * The card's weigh-ins (5.6, ruled O200): the last 8 weights of the client's progress series in the API's
 * order, oldest first. A weight entered with a check-in is on the check-in, so both kinds count. Each keeps its
 * date as the chart's axis prints it, the year only outside the series' year (O313).
 */
export const clientsWeights = (series: ProgressSeries): GdWeighIn[] =>
  series.events
    .flatMap((e) =>
      e.kind !== 'PLAN_PUBLISHED' && e.weightKg !== null
        ? [{ kg: e.weightKg, date: formatShortDate(e.date, series.today) }]
        : [],
    )
    .slice(-CHART_POINTS);

/** After a page closes: the row of the client that was open, or the search field when the list no longer holds it. */
export const clientsFocusAfterClose = (
  pages: ClientsPages,
  id: string | null,
): { row: number } | 'search' => {
  const row = clientsIndexOf(pages, id);
  return row === null ? 'search' : { row };
};

/** Where a client is in the pages that have arrived, or null: the selection keeps to a client still in the list (7.4). */
export const clientsIndexOf = (pages: ClientsPages, id: string | null): number | null => {
  if (id === null) return null;
  for (const [page, rows] of pages) {
    const at = rows.findIndex((row) => row?.id === id);
    if (at !== -1) return page * CLIENTS_PAGE_ROWS + at;
  }
  return null;
};
