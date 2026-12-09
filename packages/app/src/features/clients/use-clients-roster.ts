'use client';

import { useQueries, useQuery } from '@tanstack/react-query';
import { useRef } from 'react';
import type { RosterRow } from '@gymos/contracts';
import { useDebouncedValue } from '@gymos/platform';
import type { ClientsShow, ClientsSort } from './clients-copy';
import {
  clientsLaterPageOptions,
  clientsPageOptions,
  clientsPagesFor,
  clientsShownCount,
} from './clients-pages';

/** A scrubber drag crosses many pages: a page is read once the window has rested on it this long. */
const PAGE_REST_MS = 120;

export type ClientsQuery = { q: string; show: ClientsShow; sort: ClientsSort };

/**
 * The roster by position: the first page (the chips' counts and the list's length) and the pages under the
 * drawn rows. While a new search, chip or order is on its way the last answer stays (`stale`).
 */
export const useClientsRoster = (
  { q, show, sort }: ClientsQuery,
  win: { start: number; end: number },
) => {
  const base = {
    sort,
    ...(q === '' ? {} : { q }),
    ...(show === 'all' ? {} : { status: show }),
  };
  const first = useQuery(clientsPageOptions(base, 0));
  const counts = first.data?.counts ?? null;
  // The chip whose answer is on screen: the old rows all stay until the new answer lands (7.3).
  const shownShow = useRef(show);
  if (first.data !== undefined && !first.isPlaceholderData) shownShow.current = show;
  const count = clientsShownCount(counts, show, shownShow.current, first.isPlaceholderData);
  const wanted = useDebouncedValue(
    clientsPagesFor(win, count)
      .filter((page) => page > 0)
      .join(','),
    PAGE_REST_MS,
  );
  const later = wanted === '' ? [] : wanted.split(',').map(Number);
  const answers = useQueries({
    queries: later.map((page) => clientsLaterPageOptions(base, page)),
  });
  const pages = new Map<number, readonly RosterRow[]>();
  const failed = new Map<number, () => void>();
  if (first.data !== undefined) pages.set(0, first.data.items);
  later.forEach((page, i) => {
    const answer = answers[i];
    if (answer?.data !== undefined) pages.set(page, answer.data.items);
    else if (answer?.isError === true) failed.set(page, () => void answer.refetch());
  });
  return {
    loading: first.data === undefined && !first.isError,
    failed: first.data === undefined && first.isError,
    /** The rows and counts shown belong to the previous search, chip or order. */
    stale: first.isPlaceholderData,
    counts,
    count,
    pages,
    /** Later pages that failed, each with its retry (6, "Not drawn"). */
    failedPages: failed,
    retry: () => void first.refetch(),
  };
};

export type ClientsRoster = ReturnType<typeof useClientsRoster>;
