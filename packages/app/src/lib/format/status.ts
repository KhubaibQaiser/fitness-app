import type { PlanSummary, RosterStatus, Verdict } from '@gymos/contracts';
import { formatDate } from './dates';

/**
 * Status words: one exhaustive mapping from each engine enum to a label, an icon and a tone, so no
 * enum text reaches the UI. Unknown values throw. "Check‑in" carries a non-breaking hyphen (U+2011),
 * so a line never breaks after the hyphen (O52).
 */

export type StatusTone = 'success' | 'warning' | 'danger' | 'info' | 'neutral';
/** Names from `@gymos/ui`'s icon set; F5's components draw them. */
export type StatusIcon =
  | 'AlertTriangle'
  | 'Bell'
  | 'Check'
  | 'ClipboardList'
  | 'Info'
  | 'Pencil'
  | 'Scale'
  | 'ShieldAlert'
  | 'Target'
  | 'UserPlus';
export type StatusWords = {
  readonly label: string;
  readonly icon: StatusIcon;
  readonly tone: StatusTone;
};

const CHECK_IN = 'Check‑in';
const NBSP = ' ';

const lookup = <K extends string>(table: Record<K, StatusWords>, what: string, value: string) => {
  if (!Object.hasOwn(table, value)) throw new Error(`Unknown ${what}: ${value}`);
  return table[value as K];
};

const ON_TRACK: StatusWords = { label: 'On track', icon: 'Check', tone: 'success' };

// The roster's one reason code per client (packages/modules/src/coaching/attention.ts); null is on track.
type ClientStatusCode = 'RED_FLAG' | 'CHECKIN_OVERDUE' | 'OFF_TRACK' | 'CHECKIN_DUE' | 'NEW_CLIENT';
const CLIENT_STATUS: Record<ClientStatusCode, StatusWords> = {
  RED_FLAG: { label: 'Red flag', icon: 'ShieldAlert', tone: 'danger' },
  CHECKIN_OVERDUE: { label: `${CHECK_IN} overdue`, icon: 'AlertTriangle', tone: 'danger' },
  OFF_TRACK: { label: 'Off track', icon: 'Target', tone: 'warning' },
  CHECKIN_DUE: { label: `${CHECK_IN} due`, icon: 'ClipboardList', tone: 'info' },
  NEW_CLIENT: { label: 'New client', icon: 'UserPlus', tone: 'info' },
};

/** "Check‑in 109 d overdue", "Red flag", "On track" */
export const clientStatusWords = (status: RosterStatus): StatusWords => {
  if (status.code === null) return ON_TRACK;
  const words = lookup(CLIENT_STATUS, 'client status', status.code);
  if (status.code !== 'CHECKIN_OVERDUE' || status.daysOverdue === null) return words;
  return { ...words, label: `${CHECK_IN} ${status.daysOverdue}${NBSP}d overdue` };
};

const VERDICT: Record<Verdict['type'], StatusWords> = {
  HOLD: ON_TRACK,
  ADJUST_TARGETS: { label: 'Adjust targets', icon: 'Target', tone: 'warning' },
  ADHERENCE_FOCUS: { label: 'Focus on adherence', icon: 'ClipboardList', tone: 'warning' },
  PLATEAU_PROTOCOL: { label: 'Plateau', icon: 'Scale', tone: 'warning' },
  REFER_REVIEW: { label: 'Refer for review', icon: 'ShieldAlert', tone: 'danger' },
  INSUFFICIENT_DATA: { label: 'Not enough data yet', icon: 'Info', tone: 'neutral' },
};

/** A check-in's verdict: "On track", "Not enough data yet" */
export const verdictWords = (type: string): StatusWords =>
  lookup(VERDICT, 'check-in verdict', type);

const PLAN_STATUS: Record<PlanSummary['status'], StatusWords> = {
  DRAFT: { label: 'Draft', icon: 'Pencil', tone: 'warning' },
  PUBLISHED: { label: 'Published', icon: 'Check', tone: 'success' },
  NEEDS_REVIEW: { label: 'Needs review', icon: 'AlertTriangle', tone: 'danger' },
  SUPERSEDED: { label: 'Superseded', icon: 'Info', tone: 'neutral' },
  ARCHIVED: { label: 'Archived', icon: 'Info', tone: 'neutral' },
};

/** "Draft v2", "Published v3", "Needs review" */
export const planStatusWords = (status: string, version?: number): StatusWords => {
  const words = lookup(PLAN_STATUS, 'plan status', status);
  const versioned = (status === 'DRAFT' || status === 'PUBLISHED') && version !== undefined;
  return versioned ? { ...words, label: `${words.label} v${version}` } : words;
};

// The notification_type enum in packages/db/src/schema/enums.ts; the test reads it to stay exhaustive.
export const NOTIFICATION_KINDS = [
  'CHECKIN_DUE',
  'CHECKIN_OVERDUE',
  'OFF_TRACK',
  'RED_FLAG',
  'PLAN_NEEDS_REVIEW',
  'PLAN_PUBLISHED',
  'MILESTONE',
  'SYSTEM',
] as const;
const NOTIFICATION: Record<(typeof NOTIFICATION_KINDS)[number], StatusWords> = {
  CHECKIN_DUE: { label: `${CHECK_IN} due`, icon: 'ClipboardList', tone: 'info' },
  CHECKIN_OVERDUE: { label: `${CHECK_IN} overdue`, icon: 'AlertTriangle', tone: 'danger' },
  OFF_TRACK: { label: 'Off track', icon: 'Target', tone: 'warning' },
  RED_FLAG: { label: 'Red flag', icon: 'ShieldAlert', tone: 'danger' },
  PLAN_NEEDS_REVIEW: { label: 'Plan needs review', icon: 'AlertTriangle', tone: 'danger' },
  PLAN_PUBLISHED: { label: 'Plan published', icon: 'Check', tone: 'success' },
  MILESTONE: { label: 'Milestone', icon: 'Target', tone: 'success' },
  SYSTEM: { label: 'Update', icon: 'Bell', tone: 'neutral' },
};

/** A notification's kind: "Check‑in overdue", "Plan published" */
export const notificationWords = (type: string): StatusWords =>
  lookup(NOTIFICATION, 'notification kind', type);

type TrackStatus = 'ahead' | 'on-track' | 'behind';
const TRACK: Record<TrackStatus, StatusWords> = {
  ahead: { label: 'Ahead', icon: 'Check', tone: 'success' },
  'on-track': ON_TRACK,
  behind: { label: 'Behind', icon: 'Target', tone: 'warning' },
};

/**
 * Weight against the goal's projection. With no weigh-in since the goal started there is nothing to
 * judge, so it reads "No weigh-ins since 6 Aug", never "Needs focus" (bug 13).
 */
export const trackStatusWords = (input: {
  status: string;
  weighInsSinceStart: number;
  goalStartDate: string;
}): StatusWords => {
  const words = lookup(TRACK, 'track status', input.status);
  if (input.weighInsSinceStart > 0) return words;
  return {
    label: `No weigh‑ins since ${formatDate(input.goalStartDate)}`,
    icon: 'Scale',
    tone: 'neutral',
  };
};
