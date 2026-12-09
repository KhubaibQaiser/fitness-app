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

/**
 * The later pages to read now, from the pages under the rested window. None while a new search, chip or order
 * is on its way (the rows on screen are the last answer's, 7.3), and none past the list's end: the window can
 * still rest on the old, longer list when a shorter answer lands.
 */
export const clientsLaterPages = (
  wanted: readonly number[],
  count: number,
  stale: boolean,
): number[] => (stale ? [] : wanted.filter((page) => page > 0 && page * CLIENTS_PAGE_ROWS < count));

export type ClientsPages = ReadonlyMap<number, readonly (RosterRow | null)[]>;

/**
 * Each client once. Pages are read at different moments, so a client whose place moved between two reads can
 * be in both: the first place in list order keeps it and the later one waits. `repeated` tells the caller to
 * read the list again.
 */
export const clientsUnique = (
  pages: ReadonlyMap<number, readonly RosterRow[]>,
): { pages: ClientsPages; repeated: boolean } => {
  const seen = new Set<string>();
  let repeated = false;
  const out = new Map<number, readonly (RosterRow | null)[]>();
  for (const page of [...pages.keys()].sort((a, b) => a - b)) {
    out.set(
      page,
      (pages.get(page) ?? []).map((row) => {
        if (!seen.has(row.id)) {
          seen.add(row.id);
          return row;
        }
        repeated = true;
        return null;
      }),
    );
  }
  return { pages: out, repeated };
};

/** A failed page repeats its message this often: fewer rows than any window shows, so one is always in view. */
const FAILED_EVERY_ROWS = 6;

/**
 * A failed next page (section 6): its waiting rows stop breathing (`still`), and its first row carries the
 * message and the retry. So does every sixth row after it: a scrubber jump lands in the middle of a page,
 * where the first row is far out of view.
 */
export const clientsFailedAt = (
  index: number,
  failed: ReadonlyMap<number, () => void>,
): { retry: (() => void) | null; still: boolean } => {
  const retry = failed.get(Math.floor(index / CLIENTS_PAGE_ROWS));
  if (retry === undefined) return { retry: null, still: false };
  return {
    retry: (index % CLIENTS_PAGE_ROWS) % FAILED_EVERY_ROWS === 0 ? retry : null,
    still: true,
  };
};

/** The row at a place in the list, or null while its page has not arrived (a waiting row). */
export const clientsRowAt = (pages: ClientsPages, index: number): RosterRow | null =>
  pages.get(Math.floor(index / CLIENTS_PAGE_ROWS))?.[index % CLIENTS_PAGE_ROWS] ?? null;

const pageRead = (query: Omit<RosterQuery, 'cursor' | 'position'>, page: number) => {
  const position = page * CLIENTS_PAGE_ROWS;
  return {
    queryKey: qk.rosterPage(query, position),
    queryFn: () => api.clients.roster({ ...query, position }),
  };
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
