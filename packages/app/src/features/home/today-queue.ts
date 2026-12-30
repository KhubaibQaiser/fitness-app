import {
  isTimeout,
  type IntakeDraftSummary,
  type Today,
  type TodayCoach,
  type TodayItem,
} from '@gymos/contracts';
import { formatRestrictionLabel } from '@gymos/core/nutrition';
import type { WeightUnit } from '@gymos/core/units';
import type { StatusChipTone } from '@gymos/ui';
import { formatDate } from '../../lib/format/dates';
import {
  clientStatusWords,
  intakeDraftWords,
  PLANS_BLOCKED,
  planStatusWords,
  type StatusIcon,
  type StatusWords,
} from '../../lib/format/status';
import { formatBodyWeight } from '../../lib/format/units';

/**
 * Today's queue as data (S02): the groups in urgency order, each row's words, chip, action and route,
 * and the counts the top line and chips show, all from one list so they can't disagree.
 */

export type { TodayActivity, TodayCoach, TodayWeek } from '@gymos/contracts';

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

/** The check-in engine's red flags (`RedFlag` in @gymos/core), in words. A flag without words says only "Flagged". */
export const FLAG_WORDS: Partial<Record<string, string>> = {
  BP_CRISIS: 'Very high blood pressure',
  BP_ELEVATED_WITH_MEDICAL: 'Raised blood pressure',
  RHR_SPIKE: 'A jump in resting heart rate',
  RAPID_LOSS: 'Rapid weight loss',
};

/**
 * The fuller reason on red-flag and blocked-plan rows (F7.10). The API sends null to a viewer who may
 * not read it (O154); the row then says only what its chip already does.
 */
const detailWords = (item: TodayItem): string | null => {
  const detail = item.detail ?? null;
  if (detail === null) return null;
  if (detail.kind === 'RED_FLAG') {
    const first = detail.flags.map((f) => FLAG_WORDS[f]).find((w) => w !== undefined);
    return `${first ?? 'Flagged'} at the ${formatDate(detail.scheduledFor)} ${CHECK_IN}`;
  }
  const [first, ...rest] = [
    ...detail.conflicts.map((c) => ({ foodName: c.foodName, with: c.allergen })),
    ...detail.ruleConflicts.map((c) => ({
      foodName: c.foodName,
      with: formatRestrictionLabel(c.rule),
    })),
  ];
  if (first === undefined) return null;
  const more = rest.length === 0 ? '' : ` and ${rest.length} more`;
  return `${first.foodName}${more} · ${first.with}`;
};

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
    coach: item.coach ?? null,
  };
  const detail = detailWords(item);
  switch (reason.kind) {
    case 'RED_FLAG':
      return {
        ...base,
        status: status('RED_FLAG'),
        reason: detail ?? `Red flag since ${formatDate(reason.since)}`,
        action: { label: 'Review check‑in', href: `${hub(item.clientId)}/progress` },
      };
    case 'PLAN_NEEDS_REVIEW':
      return {
        ...base,
        status: chip(planStatusWords('NEEDS_REVIEW')),
        reason:
          detail === null
            ? `Plan v${reason.planVersion} needs review`
            : `Plan v${reason.planVersion} has ${detail}`,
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
  // O162: Today tells the check-in where it came from, so Done returns here.
  const href = `${entry.action.href}?from=today`;
  return next.length === 0 ? href : `${href}&next=${next.join(',')}`;
};

/** Narrow rows (O142): the first row leads; red-flag and blocked-plan rows show their reason. */
export const rowEmphasis = (entry: QueueEntry, lead: boolean): 'lead' | 'safety' | 'quiet' => {
  if (lead) return 'lead';
  return entry.group === 'redFlags' || entry.group === 'plansBlocked' ? 'safety' : 'quiet';
};

/** What the hand-off compares: one scope's list, once it has loaded. */
export type QueueSnapshot = { scopeKey: string; loaded: boolean; entries: QueueEntry[] };
/** A row drawn while it leaves: the rows that came before it keep its place, and the old lead keeps its look. */
export type LeavingRow = { entry: QueueEntry; preceding: string[]; wasLead: boolean };
export type HandOff = { leaving: LeavingRow[]; message: string | null; nextLead: string | null };

// One object, so setting "nothing" twice doesn't re-render.
const NO_HAND_OFF: HandOff = { leaving: [], message: null, nextLead: null };

/**
 * What a list update means. Rows gone from the same loaded scope leave; when the lead is among them,
 * the next row leads, with a status to speak. A scope switch or a first load is a new list, not a task
 * done: nothing leaves, nothing is said and focus stays where it is (review 1, blocker 1).
 */
export const handOff = (
  previous: QueueSnapshot,
  next: QueueSnapshot,
  filter: FilterKey | null,
): HandOff => {
  if (previous.scopeKey !== next.scopeKey || !previous.loaded || !next.loaded) return NO_HAND_OFF;
  const gone = previous.entries.filter((p) => !next.entries.some((e) => e.key === p.key));
  if (gone.length === 0) return NO_HAND_OFF;
  const oldLead = filterEntries(previous.entries, filter)[0];
  const leaving = gone.map((entry) => ({
    entry,
    preceding: previous.entries.slice(0, previous.entries.indexOf(entry)).map((e) => e.key),
    wasLead: entry === oldLead,
  }));
  if (oldLead === undefined || !gone.includes(oldLead)) {
    return { leaving, message: null, nextLead: null };
  }
  const lead = filterEntries(next.entries, filter)[0];
  return {
    leaving,
    message: leadDoneMessage(oldLead.name, lead?.name),
    nextLead: lead?.key ?? null,
  };
};

export type QueueRowModel = {
  entry: QueueEntry;
  leaving: boolean;
  /** Drawn as the lead: the first row once it has grown, or the old lead while it leaves. */
  lead: boolean;
  /** The roving list's one Tab stop (spec layout 6). */
  tabStop: boolean;
};

/**
 * The rows to draw. A leaving row stays at its own place, after the nearest row that came before it
 * and is still drawn. `heldLead` is the new lead before it grows: it already has focus and the count,
 * and takes the lead's look when the gap has closed.
 */
export const queueRows = (
  visible: QueueEntry[],
  leaving: LeavingRow[],
  heldLead: string | null,
  activeKey: string | null,
): QueueRowModel[] => {
  const stop = visible.some((e) => e.key === activeKey) ? activeKey : visible[0]?.key;
  const rows: QueueRowModel[] = visible.map((entry, i) => ({
    entry,
    leaving: false,
    lead: i === 0 && entry.key !== heldLead,
    tabStop: entry.key === stop,
  }));
  for (const { entry, preceding, wasLead } of leaving) {
    let at = 0;
    for (let i = preceding.length - 1; i >= 0; i -= 1) {
      const found = rows.findIndex((r) => r.entry.key === preceding[i]);
      if (found >= 0) {
        at = found + 1;
        break;
      }
    }
    rows.splice(at, 0, { entry, leaving: true, lead: wasLead, tabStop: false });
  }
  return rows;
};

/** "Coach: you" or "Coach: Demo coach 3" on "All coaches"; nothing on "Mine". */
export const coachName = (entry: QueueEntry, scope: Today['scope']): string | undefined => {
  if (scope !== 'all' || entry.coach === null) return undefined;
  return entry.coach.isViewer ? 'you' : entry.coach.name;
};

/**
 * Who a rail activity is about, before its time: the client, then its coach on "All coaches" only (the
 * mock's "Demo client 11 · You · 2 h ago"). The API names the coach on every activity.
 */
export const activityWho = (
  a: Pick<NonNullable<Today['activity']>[number], 'clientName' | 'coach'>,
  scope: Today['scope'],
): string =>
  scope === 'all' && a.coach
    ? `${a.clientName} · ${a.coach.isViewer ? 'You' : a.coach.name}`
    : a.clientName;

/** A group's count for its heading and label. While its last row leaves it keeps the old count, never "· 0". */
export const groupCount = (rows: readonly Pick<QueueRowModel, 'leaving'>[]): number => {
  const staying = rows.filter((r) => !r.leaving).length;
  return staying === 0 ? rows.length : staying;
};

/** A group's heading leaves with its last row, so it never stands alone over the gap the row left. */
export const groupLeaving = (rows: readonly Pick<QueueRowModel, 'leaving'>[]): boolean =>
  rows.every((r) => r.leaving);

/** Between groups: the mock's `.groups` gap, 20 px on phones and 24 from 744 px (`md` is 768). */
export const GROUP_GAP = '20px tablet:24px desktop:24px' as const;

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
 * (offline) keeps the queue under a banner. `paused` is TanStack's offline: on web it holds a fetch
 * back instead of failing it, so nothing is `failed` (review 1, blocker 2).
 */
export const todayView = (q: {
  today: Today | undefined;
  failed: boolean;
  networkFailure: boolean;
  paused?: boolean;
  entries: number;
  clientCount: number | undefined;
}): TodayView => {
  const stuck = q.failed || q.paused === true;
  // Offline with nothing loaded to show: the error state, never skeletons that can't end.
  if (q.today === undefined) return stuck ? { kind: 'error' } : { kind: 'loading' };
  if (q.failed && !q.networkFailure) return { kind: 'error' };
  if (q.entries > 0) return { kind: 'queue', offline: stuck };
  // Nor a guessed all clear.
  if (q.clientCount === undefined) return stuck ? { kind: 'error' } : { kind: 'loading' };
  return q.clientCount === 0
    ? { kind: 'firstRun' }
    : { kind: 'allClear', nextDueOn: q.today.nextDueOn };
};

/**
 * No response arrived. Browsers and React Native reject with a TypeError, Expo's native fetch with
 * "fetch failed: …" (auth's rule in features/auth/auth-outcomes.ts is narrower: there only a failed fetch's own words count).
 */
export const isNetworkFailure = (error: unknown): boolean =>
  error instanceof TypeError ||
  isTimeout(error) ||
  (error instanceof Error && error.message.startsWith('fetch failed: '));
