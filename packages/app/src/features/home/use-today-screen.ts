'use client';

import { useInfiniteQuery } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import type { ClientScope } from '@gymos/contracts';
import { haptic } from '@gymos/platform';
import { rosterQueryOptions, useMe, usePublicConfig, useToday } from '../../api';
import { formatTime } from '../../lib/format/dates';
import { unitPrefsFrom } from '../../lib/unit-prefs';
import { useAppRouter } from '../shell/use-app-router';
import { focusRow, rowIndexOf } from './queue-focus';
import { setScopeChoice, showsScopeSwitch, useScopeChoice } from './scope-choice';
import {
  filterCounts,
  filterEntries,
  isNetworkFailure,
  queueEntries,
  queueKey,
  queueRows,
  todayView,
  topLineParts,
  type FilterKey,
} from './today-queue';
import { useLeadHandOff } from './use-lead-hand-off';

/** Everything Today draws, from one GET /v1/today (S02). The screen only renders this. */
export const useTodayScreen = () => {
  const router = useAppRouter();
  const me = useMe();
  const config = usePublicConfig();
  const userId = me.data?.userId;
  const choice = useScopeChoice(userId);
  // "Mine" is offered only where it is the server's default (O152), so picking it again asks for the
  // default: the cached query, with no skeletons and no second fetch.
  const asked = choice === null || choice === 'mine' ? undefined : choice;
  const today = useToday(asked);
  const { data } = today;
  const unit = unitPrefsFrom(me.data, config.data).weight;
  const entries = useMemo(() => (data ? queueEntries(data, unit) : []), [data, unit]);
  const [filter, setFilter] = useState<FilterKey | null>(null);
  const visible = useMemo(() => filterEntries(entries, filter), [entries, filter]);

  // Tells first run (0 clients) from all clear; asked only when the queue is empty.
  const rosterAsked = data !== undefined && entries.length === 0;
  const roster = useInfiniteQuery({
    // As `useToday`: an explicit "Mine" asks the default key, not a second query.
    ...rosterQueryOptions(asked === undefined ? {} : { scope: asked }),
    enabled: rosterAsked,
  });
  // A query that is no longer asked keeps its old error; only a roster still asked counts.
  const rosterFailed = rosterAsked && roster.isError;
  const view = todayView({
    today: data,
    failed: today.isError || rosterFailed,
    networkFailure: isNetworkFailure(today.error ?? (rosterFailed ? roster.error : null)),
    // TanStack holds a fetch back while the browser is offline, so nothing fails on web.
    paused: today.fetchStatus === 'paused' || (rosterAsked && roster.fetchStatus === 'paused'),
    entries: entries.length,
    clientCount: roster.data?.pages[0]?.counts.all,
  });

  const lead = useLeadHandOff(asked ?? 'default', data !== undefined, entries, filter);
  // The roving list's Tab stop: the row last focused, else the first.
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const [pulled, setPulled] = useState(false);

  const roles = me.data?.roles ?? [];
  const scope: ClientScope = choice ?? data?.scope ?? 'mine';
  // Only a coach profile's default is `mine` (O152). Once a coach has picked, the switch stays, also
  // while the other scope loads, so focus stays on it.
  const switchShown =
    choice === null
      ? data !== undefined && showsScopeSwitch(roles, data.scope)
      : showsScopeSwitch(roles, 'mine');
  const retry = () => {
    void today.refetch();
    if (rosterFailed) void roster.refetch();
  };

  return {
    view,
    scope,
    switchShown,
    onScope: (next: ClientScope) => {
      if (userId !== undefined) setScopeChoice(userId, next);
    },
    topLine: topLineParts(entries),
    counts: filterCounts(entries),
    filter,
    onChip: (key: FilterKey) => {
      haptic('select');
      setFilter((current) => (current === key ? null : key));
    },
    clearFilter: () => setFilter(null),
    entries,
    visible,
    rows: queueRows(
      visible,
      lead.leaving.filter((l) => filterEntries([l.entry], filter).length > 0),
      lead.heldLead,
      activeKey,
    ),
    onRowExited: lead.onRowExited,
    status: lead.status,
    week: data?.week ?? null,
    activity: data?.activity ?? [],
    asOf: today.dataUpdatedAt > 0 ? formatTime(new Date(today.dataUpdatedAt).toISOString()) : '',
    retry,
    // Pull to refresh (native): the system control spins only for a pull, not for the pulse's refetch.
    refreshing: pulled,
    onRefresh: () => {
      setPulled(true);
      // `refetch` resolves with the error state instead of rejecting, so this always runs.
      void today.refetch().then(() => setPulled(false));
    },
    open: (href: string) => router.push(href),
    onQueueFocus: (e: { target: unknown }) => {
      const index = rowIndexOf(e.target, visible);
      const row = index === null ? undefined : visible[index];
      if (row !== undefined) setActiveKey(row.key);
    },
    onQueueKey: (e: {
      key: string;
      target: unknown;
      metaKey?: boolean;
      ctrlKey?: boolean;
      altKey?: boolean;
      preventDefault: () => void;
    }) => {
      const result = queueKey(e, rowIndexOf(e.target, visible), visible);
      if (result === null) return;
      e.preventDefault();
      if ('navigate' in result) router.push(result.navigate);
      else {
        const target = visible[result.focus];
        if (target !== undefined) focusRow(target.key);
      }
    },
  };
};

export type TodayScreenModel = ReturnType<typeof useTodayScreen>;
