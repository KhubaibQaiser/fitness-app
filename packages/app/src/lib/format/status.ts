import type { PlanSummary, RosterStatus, Verdict } from '@gymos/contracts';
import { formatDate } from './dates';

/**
 * Status words: one exhaustive mapping from each engine enum to a label, an icon and a tone, so no
 * enum text reaches the UI. Unknown values throw. "Check‑in" carries a non-breaking hyphen (U+2011),
 * so a line never breaks after the hyphen (O52).
 */

/** `@gymos/ui`'s status chip tones, plus 'neutral' for words no chip draws (F5c, Phase 2's call). */
export type StatusTone =
  'calm' | 'warning' | 'danger' | 'info' | 'warningSolid' | 'draft' | 'neutral';
/** Names from `@gymos/ui`'s icon set; F5's components draw them. */
export type StatusIcon =
  | 'AlertTriangle'
  | 'Bell'
  | 'Calendar'
  | 'Check'
  | 'ClipboardList'
  | 'Clock'
  | 'Flag'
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

const hasStatusKey = <K extends string>(table: Record<K, StatusWords>, value: string): value is K =>
  Object.hasOwn(table, value);

const lookup = <K extends string>(table: Record<K, StatusWords>, what: string, value: string) => {
  if (!hasStatusKey(table, value)) throw new Error(`Unknown ${what}: ${value}`);
  return table[value];
};

const ON_TRACK: StatusWords = { label: 'On track', icon: 'Check', tone: 'calm' };
// The kit sheet's chips (O66, O140): overdue is amber with a clock, a red flag a flag, due today a calendar.
const RED_FLAG: StatusWords = { label: 'Red flag', icon: 'Flag', tone: 'danger' };
const CHECKIN_OVERDUE: StatusWords = {
  label: `${CHECK_IN} overdue`,
  icon: 'Clock',
  tone: 'warning',
};
const CHECKIN_DUE: StatusWords = { label: `${CHECK_IN} due`, icon: 'Calendar', tone: 'calm' };
const OFF_TRACK: StatusWords = { label: 'Off track', icon: 'Target', tone: 'warning' };
// A blocked plan's chip reads "Plan blocked", the kit's word (O140).
const PLAN_BLOCKED: StatusWords = {
  label: 'Plan blocked',
  icon: 'AlertTriangle',
  tone: 'warningSolid',
};

// The roster's one reason code per client (packages/modules/src/coaching/attention.ts); null is on track.
type ClientStatusCode = 'RED_FLAG' | 'CHECKIN_OVERDUE' | 'OFF_TRACK' | 'CHECKIN_DUE' | 'NEW_CLIENT';
const CLIENT_STATUS: Record<ClientStatusCode, StatusWords> = {
  RED_FLAG,
  CHECKIN_OVERDUE,
  OFF_TRACK,
  CHECKIN_DUE,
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
  ADHERENCE_FOCUS: { label: 'Adherence first', icon: 'ClipboardList', tone: 'warning' },
  PLATEAU_PROTOCOL: { label: 'Plateau', icon: 'Scale', tone: 'warning' },
  REFER_REVIEW: { label: 'Red flag', icon: 'ShieldAlert', tone: 'danger' },
  INSUFFICIENT_DATA: { label: 'Not enough data yet', icon: 'Info', tone: 'neutral' },
};

const COMPLETED: StatusWords = { label: 'Completed', icon: 'Check', tone: 'neutral' };

/** A check-in's verdict: "On track", "Not enough data yet"; "Completed" for a check-in with none. */
export const verdictWords = (type: string | null): StatusWords =>
  type === null ? COMPLETED : lookup(VERDICT, 'check-in verdict', type);

const PLAN_STATUS: Record<PlanSummary['status'], StatusWords> = {
  DRAFT: { label: 'Draft', icon: 'Pencil', tone: 'draft' },
  PUBLISHED: { label: 'Published', icon: 'Check', tone: 'calm' },
  NEEDS_REVIEW: PLAN_BLOCKED,
  SUPERSEDED: { label: 'Superseded', icon: 'Info', tone: 'neutral' },
  ARCHIVED: { label: 'Archived', icon: 'Info', tone: 'neutral' },
};

/** The blocked-plans filter and group (O142). */
export const PLANS_BLOCKED = 'Plans blocked';

/** "Draft v2", "Published v3", "Plan blocked" */
export const planStatusWords = (status: string, version?: number): StatusWords => {
  const words = lookup(PLAN_STATUS, 'plan status', status);
  const versioned = (status === 'DRAFT' || status === 'PUBLISHED') && version !== undefined;
  return versioned ? { ...words, label: `${words.label} v${version}` } : words;
};

/** An intake draft's chip, "Intake, step 3 of 5", from the draft's step and its total. */
export const intakeDraftWords = ({ step, total }: { step: number; total: number }): StatusWords => {
  if (!Number.isInteger(step) || !Number.isInteger(total) || step < 1 || step > total) {
    throw new Error(`Invalid intake step: ${step} of ${total}`);
  }
  return { label: `Intake, step ${step} of ${total}`, icon: 'Pencil', tone: 'draft' };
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
// A kind shares its client status's words, so one thing has one name on screen (Phase 2's call).
const NOTIFICATION: Record<(typeof NOTIFICATION_KINDS)[number], StatusWords> = {
  CHECKIN_DUE,
  CHECKIN_OVERDUE,
  OFF_TRACK,
  RED_FLAG,
  PLAN_NEEDS_REVIEW: PLAN_BLOCKED,
  PLAN_PUBLISHED: { label: 'Plan published', icon: 'Check', tone: 'calm' },
  MILESTONE: { label: 'Milestone', icon: 'Target', tone: 'calm' },
  SYSTEM: { label: 'Update', icon: 'Bell', tone: 'neutral' },
};

/** A notification's kind: "Check‑in overdue", "Plan published" */
export const notificationWords = (type: string): StatusWords =>
  lookup(NOTIFICATION, 'notification kind', type);

type TrackStatus = 'ahead' | 'on-track' | 'behind';
const TRACK: Record<TrackStatus, StatusWords> = {
  ahead: { label: 'Ahead', icon: 'Check', tone: 'calm' },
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
