'use client';

import { onlineManager, useQueries, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useSyncExternalStore } from 'react';
import type { RosterRow } from '@gymos/contracts';
import { useDebouncedValue } from '@gymos/platform';
import { qk } from '../../api';
import type { ClientsShow, ClientsSort } from './clients-copy';
import {
  clientsLaterPageOptions,
  clientsLaterPages,
  clientsPageOptions,
  clientsPagesFor,
  clientsShownCount,
  clientsUnique,
  type ClientsPages,
} from './clients-pages';

/** A scrubber drag crosses many pages: a page is read once the window has rested on it this long. */
const PAGE_REST_MS = 120;

const subscribeOnline = (cb: () => void) => onlineManager.subscribe(cb);
const isOnline = () => onlineManager.isOnline();
const onServer = () => true;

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
  const online = useSyncExternalStore(subscribeOnline, isOnline, onServer);
  const missing = first.data === undefined && (first.isError || first.fetchStatus === 'paused');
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
  const stale = first.isPlaceholderData;
  const later = clientsLaterPages(wanted === '' ? [] : wanted.split(',').map(Number), count, stale);
  const answers = useQueries({
    queries: later.map((page) => clientsLaterPageOptions(base, page)),
  });
  const read = new Map<number, readonly RosterRow[]>();
  const failedNow = new Map<number, () => void>();
  if (first.data !== undefined) read.set(0, first.data.items);
  later.forEach((page, i) => {
    const answer = answers[i];
    if (answer?.data !== undefined) read.set(page, answer.data.items);
    // While a retry runs the page is waiting again, not failed.
    else if (answer?.isError === true && !answer.isFetching)
      failedNow.set(page, () => void answer.refetch());
  });
  const unique = clientsUnique(read);
  // The list moved between two reads: read it again.
  // ponytail: once per set of pages; a server that keeps repeating a client leaves that place waiting.
  const client = useQueryClient();
  const repeated = unique.repeated ? [...read.keys()].join(',') : '';
  useEffect(
    function refreshRepeatedRosterPages() {
      if (repeated !== '') void client.invalidateQueries({ queryKey: qk.rosterAll });
    },
    [client, repeated],
  );
  // What is on screen: while a new answer is on its way, the last settled pages, later ones too (7.3).
  const shown = useRef<{ pages: ClientsPages; failed: ReadonlyMap<number, () => void> }>({
    pages: unique.pages,
    failed: failedNow,
  });
  if (!stale) shown.current = { pages: unique.pages, failed: failedNow };
  const { pages, failed } = shown.current;
  return {
    loading: first.data === undefined && !missing,
    failed: missing,
    offline: first.data !== undefined && !online,
    /** The rows and counts shown belong to the previous search, chip or order. */
    stale,
    counts,
    count,
    pages,
    /** Later pages that failed, each with its retry (6, "Not drawn"). */
    failedPages: failed,
    retry: () => void first.refetch(),
  };
};
