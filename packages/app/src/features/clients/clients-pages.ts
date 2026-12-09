import { keepPreviousData, queryOptions } from '@tanstack/react-query';
import { api, type RosterQuery, type RosterRow } from '@gymos/contracts';
import { qk } from '../../api';
import type { ClientsShow } from './clients-copy';

/** The server's page size (`ROSTER_PAGE_SIZE`). */
export const CLIENTS_PAGE_ROWS = 50;

/**
 * The pages that hold the drawn rows `start` (inclusive) to `end` (exclusive) of a list of `count`.
 * The first page is always asked for: it carries the chips' counts and the list's length.
 */
export const clientsPagesFor = (win: { start: number; end: number }, count: number): number[] => {
  const last = Math.max(0, Math.min(win.end, count) - 1);
  const pages = new Set([0]);
  for (
    let page = Math.floor(win.start / CLIENTS_PAGE_ROWS);
    page <= Math.floor(last / CLIENTS_PAGE_ROWS);
    page += 1
  ) {
    pages.add(page);
  }
  return [...pages].sort((a, b) => a - b);
};

/**
 * How many rows the list on screen has. While a new answer is on its way the rows are still the last answer's
 * (7.3), so the count is the last chip's: counting the asked chip would cut the old list short at once.
 */
export const clientsShownCount = (
  counts: Readonly<Record<ClientsShow, number>> | null,
  asked: ClientsShow,
  last: ClientsShow,
  stale: boolean,
): number => (counts === null ? 0 : counts[stale ? last : asked]);

/** The row at a place in the list, or null while its page has not arrived (a waiting row). */
export const clientsRowAt = (
  pages: ReadonlyMap<number, readonly RosterRow[]>,
  index: number,
): RosterRow | null =>
  pages.get(Math.floor(index / CLIENTS_PAGE_ROWS))?.[index % CLIENTS_PAGE_ROWS] ?? null;

const pageRead = (query: Omit<RosterQuery, 'cursor' | 'position'>, page: number) => {
  const asked = { ...query, position: page * CLIENTS_PAGE_ROWS };
  return { queryKey: qk.roster(asked), queryFn: () => api.clients.roster(asked) };
};

/**
 * One page of the roster by its place, so a scrubber jump reads the page it lands on and none before it
 * (design 10.2). The rows on screen stay until a new answer arrives (7.3).
 */
export const clientsPageOptions = (query: Omit<RosterQuery, 'cursor' | 'position'>, page: number) =>
  queryOptions({ ...pageRead(query, page), placeholderData: keepPreviousData });

/** A page past the first: no last answer stands in, since another page's rows are not this page's. */
export const clientsLaterPageOptions = (
  query: Omit<RosterQuery, 'cursor' | 'position'>,
  page: number,
) => queryOptions(pageRead(query, page));
