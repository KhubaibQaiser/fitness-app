import type { IntakeDraftSummary, Today, TodayItem } from '@gymos/contracts';
import type { WeightUnit } from '@gymos/core/units';
import type { StatusChipTone } from '@gymos/ui';
import {
  clientStatusWords,
  formatBodyWeight,
  formatDate,
  intakeDraftWords,
  PLANS_BLOCKED,
  planStatusWords,
  type StatusIcon,
  type StatusWords,
} from '../../lib/format';

/**
 * Today's queue as data (S02): the groups in urgency order, each row's words, chip, action and route,
 * and the counts the top line and chips show, all from one list so they can't disagree.
 */

/** Fields task F7.10 adds to GET /v1/today. Optional and absent until it lands. */
export type TodayCoach = { name: string; isViewer: boolean };
export type TodayWeek = { done: number; total: number; endsOn: string };
export type TodayActivity = {
  kind: 'PLAN_PUBLISHED' | 'CLIENT_ADDED';
  clientId: string;
  clientName: string;
  planVersion?: number;
  at: string;
  coach?: TodayCoach | null;
};
export type TodayData = Today & { week?: TodayWeek | null; activity?: readonly TodayActivity[] };

export type GroupKey = keyof Today['groups'];
export type FilterKey = 'overdue' | 'dueToday' | 'drafts' | 'plansBlocked' | 'redFlags';
export type ActionLabel = 'Start check‑in' | 'Review check‑in' | 'Review plan' | 'Resume';

export type QueueEntry = {
  /** Unique across groups: a client can be in two groups. */
  key: string;
  group: GroupKey;
  /** The client's id; an intake draft's own id. */
  id: string;
  name: string;
  status: { tone: StatusChipTone; label: string; icon: StatusIcon };
  reason: string;
  /** Where a tap on the row goes: the hub, or the intake for a draft. */
  href: string;
  action: { label: ActionLabel; href: string };
  coach: TodayCoach | null;
};

/** S08's five steps; the API caps an intake draft's step at 5. */
export const INTAKE_STEP_TOTAL = 5;
/** The screens README hand-off: at most 50 ids in `next`. */
export const NEXT_MAX = 50;
const CHECK_IN = 'check‑in';

export const GROUP_ORDER: readonly GroupKey[] = [
  'redFlags',
  'plansBlocked',
  'overdue',
  'dueToday',
  'drafts',
  'intakeDrafts',
];

export const GROUP_TITLE: Record<GroupKey, string> = {
  redFlags: 'Red flags',
  plansBlocked: PLANS_BLOCKED,
  overdue: 'Overdue',
  dueToday: 'Due today',
  drafts: 'Drafts awaiting publish',
  intakeDrafts: 'Intake drafts to resume',
};

/** The chips, in the spec's order (O142). Drafts counts plan drafts and intake drafts. */
export const FILTERS: readonly { key: FilterKey; label: string; groups: readonly GroupKey[] }[] = [
  { key: 'overdue', label: 'Overdue', groups: ['overdue'] },
  { key: 'dueToday', label: 'Due today', groups: ['dueToday'] },
  { key: 'drafts', label: 'Drafts', groups: ['drafts', 'intakeDrafts'] },
  { key: 'plansBlocked', label: PLANS_BLOCKED, groups: ['plansBlocked'] },
  { key: 'redFlags', label: 'Red flags', groups: ['redFlags'] },
];

/** A chip with no clients says so in words (choice 5a). */
export const EMPTY_FILTER: Record<FilterKey, { title: string; hint?: string }> = {
  overdue: { title: `No ${CHECK_IN}s overdue` },
  dueToday: { title: `No ${CHECK_IN}s due today` },
  drafts: { title: 'No drafts' },
  plansBlocked: {
    title: 'No plans blocked',
    hint: 'Plans the safety check blocks show up here, before they can be published.',
  },
  redFlags: { title: 'No red flags' },
};

const chip = (words: StatusWords): QueueEntry['status'] => {
  if (words.tone === 'neutral') throw new Error(`No chip draws "${words.label}"`);
  return { tone: words.tone, label: words.label, icon: words.icon };
};

const status = (code: string, daysOverdue: number | null = null) =>
  chip(clientStatusWords({ code, needsAttention: true, daysOverdue }));

const coachOf = (item: TodayItem): TodayCoach | null =>
  (item as TodayItem & { coach?: TodayCoach | null }).coach ?? null;

const weighed = (item: TodayItem, unit: WeightUnit, lead: string): string | null =>
  item.lastWeight === null
    ? null
    : `${lead} ${formatBodyWeight(item.lastWeight.kg, unit)} on ${formatDate(item.lastWeight.at)}`;

const hub = (id: string) => `/clients/${id}`;

const clientEntry = (group: GroupKey, item: TodayItem, unit: WeightUnit): QueueEntry => {
  const { reason } = item;
  const base = {
    key: `${group}:${item.clientId}`,
    group,
    id: item.clientId,
    name: item.clientName,
    href: hub(item.clientId),
    coach: coachOf(item),
  };
  switch (reason.kind) {
    case 'RED_FLAG':
      return {
        ...base,
        status: status('RED_FLAG'),
        reason: `Red flag since ${formatDate(reason.since)}`,
        action: { label: 'Review check‑in', href: `${hub(item.clientId)}/history` },
      };
    case 'PLAN_NEEDS_REVIEW':
      return {
        ...base,
        status: chip(planStatusWords('NEEDS_REVIEW')),
        reason: `Plan v${reason.planVersion} needs review`,
        action: { label: 'Review plan', href: `${hub(item.clientId)}/plan` },
      };
    case 'CHECKIN_OVERDUE':
      return {
        ...base,
        status: status('CHECKIN_OVERDUE', reason.daysOverdue),
        reason: weighed(item, unit, 'Weighed') ?? `Due ${formatDate(reason.scheduledFor)}`,
        action: { label: 'Start check‑in', href: `${hub(item.clientId)}/check-in` },
      };
    case 'CHECKIN_DUE':
      return {
        ...base,
        status: status('CHECKIN_DUE'),
        reason: weighed(item, unit, 'Last weight') ?? 'No weigh‑ins yet',
        action: { label: 'Start check‑in', href: `${hub(item.clientId)}/check-in` },
      };
    case 'DRAFT_AWAITING_PUBLISH':
      return {
        ...base,
        status: chip(planStatusWords('DRAFT', reason.planVersion)),
        reason: `Plan v${reason.planVersion} waiting to publish`,
        action: { label: 'Review plan', href: `${hub(item.clientId)}/plan` },
      };
    default: {
      const never: never = reason;
      throw new Error(`Unknown Today reason: ${JSON.stringify(never)}`);
    }
  }
};

const intakeEntry = (draft: IntakeDraftSummary): QueueEntry => {
  const href = `/clients/new?draft=${draft.id}`;
  return {
    key: `intakeDrafts:${draft.id}`,
    group: 'intakeDrafts',
    id: draft.id,
    name: draft.clientName ?? 'New client',
    status: chip(intakeDraftWords({ step: draft.step, total: INTAKE_STEP_TOTAL })),
    reason: `Saved ${formatDate(draft.updatedAt)}`,
    href,
    action: { label: 'Resume', href },
    coach: null,
  };
};

/** Oldest first inside a group (spec layout 3); a group with no date keeps the server's order. */
const oldestFirst = (group: GroupKey, items: TodayItem[]): TodayItem[] => {
  const when = (item: TodayItem): string | number | null => {
    const r = item.reason;
    if (r.kind === 'RED_FLAG') return new Date(r.since).getTime();
    if (r.kind === 'CHECKIN_OVERDUE') return -r.daysOverdue;
    if (r.kind === 'CHECKIN_DUE') return r.scheduledFor;
    return null;
  };
  if (group === 'plansBlocked' || group === 'drafts') return items;
  return [...items].sort((a, b) => {
    const x = when(a);
    const y = when(b);
    if (x === null || y === null || x === y) return 0;
    return x < y ? -1 : 1;
  });
};

/** Every row in group order, oldest first inside each group. */
export const queueEntries = (today: Today, unit: WeightUnit): QueueEntry[] =>
  GROUP_ORDER.flatMap((group) => {
    if (group === 'intakeDrafts') {
      return [...today.groups.intakeDrafts]
        .sort((a, b) => Date.parse(a.updatedAt) - Date.parse(b.updatedAt))
        .map(intakeEntry);
    }
    return oldestFirst(group, today.groups[group]).map((item) => clientEntry(group, item, unit));
  });

export const filterEntries = (entries: QueueEntry[], filter: FilterKey | null): QueueEntry[] => {
  if (filter === null) return entries;
  const groups = FILTERS.find((f) => f.key === filter)?.groups ?? [];
  return entries.filter((e) => groups.includes(e.group));
};

export const filterCounts = (entries: QueueEntry[]): Record<FilterKey, number> => {
  const counts = { overdue: 0, dueToday: 0, drafts: 0, plansBlocked: 0, redFlags: 0 };
  for (const f of FILTERS) counts[f.key] = filterEntries(entries, f.key).length;
  return counts;
};

const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);

/** The top line's three fixed parts; a zero part is drawn quieter. Only draft plans, not intake. */
export const topLineParts = (entries: QueueEntry[]): { count: number; words: string }[] => {
  const count = (group: GroupKey) => entries.filter((e) => e.group === group).length;
  const overdue = count('overdue');
  const drafts = count('drafts');
  const flags = count('redFlags');
  return [
    { count: overdue, words: plural(overdue, `${CHECK_IN} overdue`, `${CHECK_IN}s overdue`) },
    {
      count: drafts,
      words: plural(drafts, 'draft plan waiting to publish', 'draft plans waiting to publish'),
    },
    { count: flags, words: plural(flags, 'red flag', 'red flags') },
  ];
};

/** A group's name for screen readers: "Overdue, 7 clients". */
export const groupLabel = (group: GroupKey, n: number) =>
  `${GROUP_TITLE[group]}, ${n} ${plural(n, 'client', 'clients')}`;

/**
 * Where a row's action goes. "Start check‑in" passes the overdue and due clients after this one, in
 * Today's order, at most 50 (screens README hand-off to S07).
 */
export const actionHref = (entry: QueueEntry, entries: QueueEntry[]): string => {
  if (entry.action.label !== 'Start check‑in') return entry.action.href;
  const due = entries.filter((e) => e.group === 'overdue' || e.group === 'dueToday');
  const next = due
    .slice(due.findIndex((e) => e.key === entry.key) + 1)
    .map((e) => e.id)
    .filter((id) => id !== entry.id)
    .slice(0, NEXT_MAX);
  return next.length === 0 ? entry.action.href : `${entry.action.href}?next=${next.join(',')}`;
};

/** Narrow rows (O142): the first row leads; red-flag and blocked-plan rows show their reason. */
export const rowEmphasis = (entry: QueueEntry, index: number): 'lead' | 'safety' | 'quiet' => {
  if (index === 0) return 'lead';
  return entry.group === 'redFlags' || entry.group === 'plansBlocked' ? 'safety' : 'quiet';
};

/** "Coach: you" or "Coach: Demo coach 3" on "All coaches"; nothing on "Mine". */
export const coachName = (entry: QueueEntry, scope: Today['scope']): string | undefined => {
  if (scope !== 'all' || entry.coach === null) return undefined;
  return entry.coach.isViewer ? 'you' : entry.coach.name;
};

/** The polite status when the lead's task is done: "Demo client 22 done. Next: Demo client 5." */
export const leadDoneMessage = (done: string, next: string | undefined) =>
  next === undefined ? `${done} done.` : `${done} done. Next: ${next}.`;

export type QueueKeyResult = { focus: number } | { navigate: string } | null;

/**
 * Keyboard inside the queue (WCAG 2.1.4): J or ↓ and K or ↑ move, C starts a check‑in on a row whose
 * action is Start check‑in. `rowIndex` is null when focus is not on a row, so the keys do nothing
 * outside the list. Enter is the row link's own key.
 */
export const queueKey = (
  e: { key: string; metaKey?: boolean; ctrlKey?: boolean; altKey?: boolean },
  rowIndex: number | null,
  entries: QueueEntry[],
): QueueKeyResult => {
  if (rowIndex === null || e.metaKey || e.ctrlKey || e.altKey) return null;
  const key = e.key.toLowerCase();
  if (key === 'j' || key === 'arrowdown')
    return { focus: Math.min(rowIndex + 1, entries.length - 1) };
  if (key === 'k' || key === 'arrowup') return { focus: Math.max(rowIndex - 1, 0) };
  const entry = entries[rowIndex];
  if (key === 'c' && entry?.action.label === 'Start check‑in') {
    return { navigate: actionHref(entry, entries) };
  }
  return null;
};

export type TodayView =
  | { kind: 'loading' }
  | { kind: 'error' }
  | { kind: 'firstRun' }
  | { kind: 'allClear'; nextDueOn: string | null }
  | { kind: 'queue'; offline: boolean };

/**
 * Which state Today draws. All clear only when the queue is truly empty and the scope has clients;
 * 0 clients is the first run. A failed refresh with a queue already loaded and no response
 * (offline) keeps the queue under a banner.
 */
export const todayView = (q: {
  today: Today | undefined;
  failed: boolean;
  networkFailure: boolean;
  entries: number;
  clientCount: number | undefined;
}): TodayView => {
  if (q.today === undefined) return q.failed ? { kind: 'error' } : { kind: 'loading' };
  if (q.failed && !q.networkFailure) return { kind: 'error' };
  if (q.entries > 0) return { kind: 'queue', offline: q.failed };
  // Offline with nothing loaded to show: the error state, never a spinner or a guessed all clear.
  if (q.clientCount === undefined) return q.failed ? { kind: 'error' } : { kind: 'loading' };
  return q.clientCount === 0
    ? { kind: 'firstRun' }
    : { kind: 'allClear', nextDueOn: q.today.nextDueOn };
};

/**
 * No response arrived. Browsers and React Native reject with a TypeError, Expo's native fetch with
 * "fetch failed: …" (the same rule as login-failure.ts).
 */
export const isNetworkFailure = (error: unknown): boolean =>
  error instanceof TypeError ||
  (error instanceof Error && error.message.startsWith('fetch failed: '));
