import type { Notification } from '@gymos/contracts';
import type { GdIconName } from '@gymos/ui';
import type { FailedSave } from '../../api/failed-save';
import { ALERT_DAY_OPTIONS, alertMillis, formatAlertTime } from '../notifications/alert-time';

/** The Inbox's words (docs/revamp/design/inbox/design.md 5, 9.2). */
export const INBOX_WORDS = {
  title: 'Inbox',
  chips: 'Show',
  markAll: 'Mark all read',
  end: 'The latest 50 notices',
  offline: 'Offline. Showing the last update.',
  online: 'Back online.',
  /** A notice whose client the list cannot name (its client was removed): not specified in the prototype. */
  noName: 'Client',
} as const;

export type InboxFilter = 'action' | 'all';
export const INBOX_CHIPS: readonly { id: InboxFilter; label: string }[] = [
  { id: 'action', label: 'Needs action' },
  { id: 'all', label: 'All' },
];

export type InboxGroup = 'today' | 'week' | 'earlier';
const GROUP_LABEL: Record<InboxGroup, string> = {
  today: 'Today',
  week: 'This week',
  earlier: 'Earlier',
};

/** The three notes (5.10). "Show all {N}" carries the All count. */
export const INBOX_NOTES = {
  clear: {
    icon: 'check',
    title: 'Inbox clear',
    line: 'Overdue check-ins, red flags and blocked plans land here.',
    action: 'Go to Today',
  },
  nothing: { icon: 'check', title: 'Nothing needs action', line: 'Every notice has been read.' },
  error: {
    icon: 'alert',
    title: "Can't load your inbox",
    line: 'Check your connection, then try again.',
    action: 'Try again',
  },
} as const satisfies Record<
  string,
  { icon: GdIconName; title: string; line: string; action?: string }
>;

export const inboxShowAll = (n: number): string => `Show all ${n}`;

/** The status line's family: its colour and weight (5.5). */
export type InboxFamily = 'flag' | 'overdue' | 'draft';

export type InboxNotice = {
  id: string;
  name: string;
  family: InboxFamily;
  icon: GdIconName;
  status: string;
  action: string;
  href: string | null;
  unread: boolean;
  /** createdAt in epoch ms. */
  ms: number;
  iso: string;
  /** "2 h ago" (5.5, Time). */
  time: string;
  /** "9 Dec, 12:25 pm", its tooltip and part of the row's name. */
  full: string;
  /** The row's accessible name (9.1). */
  label: string;
  /** The mark button's name (9.1). */
  markLabel: string;
};

const DAY = new Intl.DateTimeFormat('en-PK', ALERT_DAY_OPTIONS);

const midnight = (ms: number): number => {
  const d = new Date(ms);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
};

/** Calendar days from `ms` back to `now` on the device's clock (0 the same day); a future time counts as 0. */
export const inboxDaysBack = (ms: number, now: number): number =>
  Math.max(0, Math.round((midnight(now) - midnight(ms)) / 86_400_000));

/** "Just now", "{N} min ago", "{N} h ago", "Yesterday", "{N} d ago", else "9 Dec" (5.5). */
export const inboxTime = (ms: number, now: number): string => {
  const ago = now - ms;
  if (ago < 60_000) return 'Just now';
  if (ago < 3_600_000) return `${Math.floor(ago / 60_000)} min ago`;
  const days = inboxDaysBack(ms, now);
  if (days === 0) return `${Math.floor(ago / 3_600_000)} h ago`;
  if (days === 1) return 'Yesterday';
  if (days <= 6) return `${days} d ago`;
  return DAY.format(ms);
};

/** Today; This week (1 to 6 calendar days back); Earlier (5.4). */
export const inboxGroup = (ms: number, now: number): InboxGroup => {
  const days = inboxDaysBack(ms, now);
  return days === 0 ? 'today' : days <= 6 ? 'week' : 'earlier';
};

const text = (v: unknown): string | null => (typeof v === 'string' && v !== '' ? v : null);

/** "peanut", "tree nut" from a restriction code (open point 1: the file shows plain words). */
const allergenWords = (code: string): string => code.replace(/[_-]+/g, ' ').toLowerCase();

const overdueLine = (n: Notification): string => {
  if (n.overdueDays === null) return 'Check-in overdue';
  const days = Math.max(0, n.overdueDays);
  return `Check-in ${days} ${days === 1 ? 'day' : 'days'} overdue`;
};

const kindOf = (
  n: Notification,
): Pick<InboxNotice, 'family' | 'icon' | 'status' | 'action'> | null => {
  switch (n.type) {
    case 'RED_FLAG':
      return {
        family: 'flag',
        icon: 'flag',
        status: 'Red flag raised at check-in',
        action: 'Open client',
      };
    case 'CHECKIN_OVERDUE':
      return { family: 'overdue', icon: 'clock', status: overdueLine(n), action: 'Start check-in' };
    case 'PLAN_NEEDS_REVIEW': {
      const violation = n.payload.violation;
      const allergen = text(
        violation !== null && typeof violation === 'object' && 'allergen' in violation
          ? violation.allergen
          : undefined,
      );
      return {
        family: 'overdue',
        icon: 'alert',
        status:
          allergen === null
            ? 'Plan blocked'
            : `Plan blocked: ${allergenWords(allergen)} restriction`,
        action: 'Review plan',
      };
    }
    case 'OFF_TRACK': {
      const verdict = n.payload.verdict;
      return {
        family: 'overdue',
        icon: 'se',
        status:
          verdict === 'ADJUST_TARGETS'
            ? 'Off track: targets need adjusting'
            : verdict === 'ADHERENCE_FOCUS'
              ? 'Off track: adherence needs focus'
              : 'Off track',
        action: 'Open client',
      };
    }
    case 'CHECKIN_DUE':
      return {
        family: 'draft',
        icon: 'clock',
        status: 'Check-in due today',
        action: 'Start check-in',
      };
    // Coach-initiated and unwritten kinds are not shown (11).
    case 'PLAN_PUBLISHED':
    case 'MILESTONE':
    case 'SYSTEM':
      return null;
    default: {
      const never: never = n.type;
      throw new Error(`unknown notification type ${String(never)}`);
    }
  }
};

/**
 * One notice as the Inbox draws it, or null for a kind the Inbox does not show. Throws `AlertTimeError` on a
 * createdAt that breaks the contract (the screen shows its error note).
 */
export const inboxNotice = (n: Notification, now: number): InboxNotice | null => {
  const kind = kindOf(n);
  if (kind === null) return null;
  const ms = alertMillis(n.createdAt);
  const name = n.clientName ?? text(n.payload.clientName) ?? INBOX_WORDS.noName;
  const unread = n.readAt === null;
  const time = inboxTime(ms, now);
  const full = formatAlertTime(n.createdAt);
  return {
    id: n.id,
    name,
    ...kind,
    href: n.deepLink,
    unread,
    ms,
    iso: n.createdAt,
    time,
    full,
    label: `${name}. ${kind.status}. ${time}, ${full}. ${unread ? 'Unread. ' : ''}${kind.action}.`,
    markLabel: `Mark as read: ${name}, ${kind.status}`,
  };
};

export type InboxEntry =
  | { type: 'label'; key: string; text: string }
  | { type: 'row'; key: string; notice: InboxNotice; index: number };

/** Newest first; the same instant falls back to the higher id (UUIDv7, the later insert). */
export const inboxSort = (notices: readonly InboxNotice[]): InboxNotice[] =>
  [...notices].sort((a, b) => b.ms - a.ms || (b.id > a.id ? 1 : -1));

/**
 * What the tray draws for a filter (5.4): the day groups in order, each led by its label, newest first inside.
 * Under "Needs action" a notice shows while unread, or while `keep` holds it (it was just marked and has not
 * left yet, 7.4).
 */
export const inboxEntries = (
  notices: readonly InboxNotice[],
  filter: InboxFilter,
  now: number,
  keep: ReadonlySet<string> = new Set(),
): InboxEntry[] => {
  const shown = inboxSort(notices).filter((n) => filter === 'all' || n.unread || keep.has(n.id));
  const out: InboxEntry[] = [];
  let group: InboxGroup | null = null;
  shown.forEach((notice, index) => {
    const g = inboxGroup(notice.ms, now);
    if (g !== group) {
      group = g;
      out.push({ type: 'label', key: `group-${g}`, text: GROUP_LABEL[g] });
    }
    out.push({ type: 'row', key: notice.id, notice, index });
  });
  return out;
};

/** The live region's words (9.2). */
export const inboxSay = {
  count: (n: number): string => (n === 1 ? '1 notice.' : `${n} notices.`),
  marked: (unread: number): string => `Marked as read. ${unread} unread.`,
  markedAll: (n: number): string =>
    n === 1 ? 'Marked as read. 0 unread.' : `${n} notices marked as read.`,
  arrived: (n: InboxNotice): string => `New notice. ${n.name}. ${n.status}.`,
} as const;

export const INBOX_MARK_FAILED: FailedSave = {
  words: { failed: 'Could not mark as read.', saved: 'Marked as read.' },
  isRepeatSafe: true,
  isAllSaved: (ids) => ids === 'all',
};

/** The list's name (9.1). */
export const inboxListLabel = (n: number): string => `Notices, ${n} shown`;
