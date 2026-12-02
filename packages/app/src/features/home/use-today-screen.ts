'use client';

import { useInfiniteQuery } from '@tanstack/react-query';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'solito/navigation';
import type { ClientScope } from '@gymos/contracts';
import { haptic } from '@gymos/platform';
import { motion } from '@gymos/ui';
import { rosterQueryOptions, useMe, usePublicConfig, useToday } from '../../api';
import { formatTime } from '../../lib/format';
import { unitPrefsFrom } from '../../lib/unit-prefs';
import { announce, focusRow, rowIndexOf } from './queue-focus';
import { setScopeChoice, showsScopeSwitch, useScopeChoice } from './scope-choice';
import {
  filterCounts,
  filterEntries,
  isNetworkFailure,
  leadDoneMessage,
  queueEntries,
  queueKey,
  todayView,
  topLineParts,
  type FilterKey,
  type QueueEntry,
  type TodayData,
} from './today-queue';

/** Rows leaving after their task is done stay drawn for the exit (`fast`), at their old place. */
const withLeaving = (visible: QueueEntry[], leaving: QueueEntry[], before: QueueEntry[]) => {
  const rows = visible.map((entry) => ({ entry, leaving: false }));
  for (const entry of leaving) {
    const at = Math.min(
      Math.max(
        0,
        before.findIndex((e) => e.key === entry.key),
      ),
      rows.length,
    );
    rows.splice(at, 0, { entry, leaving: true });
  }
  return rows;
};

/** Everything Today draws, from one GET /v1/today (S02). The screen only renders this. */
export const useTodayScreen = () => {
  const router = useRouter();
  const me = useMe();
  const config = usePublicConfig();
  const userId = me.data?.userId;
  const choice = useScopeChoice(userId);
  const today = useToday(choice ?? undefined);
  const data = today.data as TodayData | undefined;
  const unit = unitPrefsFrom(me.data, config.data).weight;
  const entries = useMemo(() => (data ? queueEntries(data, unit) : []), [data, unit]);
  const [filter, setFilter] = useState<FilterKey | null>(null);
  const visible = useMemo(() => filterEntries(entries, filter), [entries, filter]);

  // Tells first run (0 clients) from all clear; asked only when the queue is empty.
  const roster = useInfiniteQuery({
    ...rosterQueryOptions(choice === null ? {} : { scope: choice }),
    enabled: data !== undefined && entries.length === 0,
  });
  const view = todayView({
    today: data,
    failed: today.isError || roster.isError,
    networkFailure: isNetworkFailure(today.error ?? roster.error),
    entries: entries.length,
    clientCount: roster.data?.pages[0]?.counts.all,
  });

  // The lead's task done: its row leaves, the next row leads, focus and a polite status follow it.
  const [leaving, setLeaving] = useState<QueueEntry[]>([]);
  const [status, setStatus] = useState('');
  const before = useRef(entries);
  const lead = useRef<QueueEntry | undefined>(undefined);
  useEffect(() => {
    const gone = before.current.filter((p) => !entries.some((e) => e.key === p.key));
    const oldLead = lead.current;
    const previous = before.current;
    before.current = entries;
    lead.current = filterEntries(entries, filter)[0];
    if (gone.length === 0 || previous.length === 0) return undefined;
    setLeaving(gone);
    if (oldLead !== undefined && gone.some((g) => g.key === oldLead.key)) {
      const next = lead.current;
      const message = leadDoneMessage(oldLead.name, next?.name);
      setStatus(message);
      announce(message);
      if (next !== undefined) focusRow(next.key);
    }
    const timer = setTimeout(() => setLeaving([]), motion.duration.fast);
    return () => clearTimeout(timer);
  }, [entries, filter]);

  const roles = me.data?.roles ?? [];
  // Once a coach has picked, the switch stays: only a coach profile's default is `mine`.
  const scope: ClientScope = data?.scope ?? 'mine';
  const switchShown =
    data !== undefined && showsScopeSwitch(roles, choice === null ? scope : 'mine');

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
    rows: withLeaving(visible, filterEntries(leaving, filter), before.current),
    status,
    week: data?.week ?? null,
    activity: data?.activity ?? [],
    asOf: today.dataUpdatedAt > 0 ? formatTime(new Date(today.dataUpdatedAt).toISOString()) : '',
    retry: () => {
      void today.refetch();
      if (roster.isError) void roster.refetch();
    },
    open: (href: string) => router.push(href),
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
