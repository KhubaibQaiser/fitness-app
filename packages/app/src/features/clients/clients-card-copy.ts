import type { RosterRow } from '@gymos/contracts';
import type { GdIconName, GdRowKind } from '@gymos/ui';
import { CLIENTS_ADHERENCE, CLIENTS_GOAL, clientsDate, clientsKind } from './clients-copy';

/** The words of the client's card (clients/design.md 5.5 to 5.7). */

type Strip = {
  icon: GdIconName | null;
  label: string;
  /** The strip's text colour token. */
  color: 'flag' | 'over' | 'draft' | 'ink2';
  /** The stage light and the chart's end dot (5.9, 5.6). */
  family: 'flag' | 'overdue' | 'draft' | 'clear';
};

const STRIP: Readonly<Record<GdRowKind, Strip>> = {
  flag: { icon: 'flag', label: 'Red flag', color: 'flag', family: 'flag' },
  overdue: { icon: 'clock', label: 'Check-in overdue', color: 'over', family: 'overdue' },
  off: { icon: 'se', label: 'Off track', color: 'over', family: 'overdue' },
  due: { icon: 'clock', label: 'Check-in due', color: 'draft', family: 'draft' },
  new: { icon: null, label: 'New client', color: 'draft', family: 'draft' },
  ok: { icon: 'check', label: 'On track', color: 'ink2', family: 'clear' },
};

const PLAN: Readonly<
  Record<NonNullable<RosterRow['plan']>['status'], { label: string; dot: 'filled' | 'hollow' }>
> = {
  PUBLISHED: { label: 'Published', dot: 'filled' },
  DRAFT: { label: 'Draft', dot: 'hollow' },
  NEEDS_REVIEW: { label: 'Needs review', dot: 'hollow' },
};

const LONG_OVERDUE_DAYS = 30;

const kg = (weight: number): string => `${weight.toFixed(1)} kg`;
/** "−3.1" or "+1.3", the minus U+2212; null when the change rounds to nothing. */
const signed = (change: number): string | null => {
  const rounded = Math.round(change * 10) / 10;
  return rounded === 0 ? null : `${rounded < 0 ? '−' : '+'}${Math.abs(rounded).toFixed(1)}`;
};

const sentenceOf = (kind: GdRowKind, row: RosterRow, today: string): string => {
  if (kind === 'overdue') {
    const long = (row.status?.daysOverdue ?? 0) > LONG_OVERDUE_DAYS;
    return `${long ? 'Long overdue. ' : ''}The check-in has not been started.`;
  }
  if (kind === 'new') {
    return row.nextDueOn === null
      ? 'No check-in yet.'
      : `No check-in yet. The first is due ${clientsDate(row.nextDueOn, today, 'inSentence')}.`;
  }
  return {
    flag: 'A check-in raised a red flag. Open the client to review it.',
    off: 'Progress is off track for the goal.',
    due: 'A check-in is due today.',
    ok: 'Nothing is waiting.',
  }[kind];
};

/** The weight figure's caption follows the weigh-in series (ruled, O200); null while the series loads. */
const weightCaption = (row: RosterRow, weights: readonly unknown[] | undefined): string | null => {
  if (weights === undefined) return null;
  if (weights.length === 1) return 'first weigh-in';
  if (row.weightChangeKg === null) return 'latest weigh-in';
  const change = signed(row.weightChangeKg);
  return change === null ? 'no change since the goal began' : `${change} kg since the goal began`;
};

export type ClientsCardDetail = {
  label: string;
  value: string;
  chip?: { label: string; dot: 'filled' | 'hollow' };
};

export type ClientsCardView = {
  /** Null when the role may not read the status. */
  strip: Strip | null;
  sentence: string | null;
  figure: { num: string; unit: string; caption: string | null } | null;
  /** "{X} kg" at the chart caption's right, for an overdue client whose chart is drawn. */
  chartLatest: string | null;
  details: ClientsCardDetail[];
};

/**
 * The card's words for one client. `weights` is the client's last weigh-ins, oldest first (at most 8),
 * or undefined while they load; only their count is read. The chart is drawn from two points up (shared 9.18).
 */
export const clientsCardView = (
  row: RosterRow,
  today: string,
  weights: readonly unknown[] | undefined,
): ClientsCardView => {
  const kind = row.status === null ? null : clientsKind(row.status);
  const days = row.status?.daysOverdue ?? null;
  const overdue = kind === 'overdue' && days !== null;
  const chart = weights !== undefined && weights.length >= 2;
  const weighed = row.weightKg !== null && weights?.length !== 0;

  const figure = overdue
    ? {
        num: String(days),
        unit: days === 1 ? 'day' : 'days',
        caption:
          row.nextDueOn === null
            ? null
            : `since ${clientsDate(row.nextDueOn, today, 'inSentence')}`,
      }
    : row.weightKg !== null && weighed
      ? { num: row.weightKg.toFixed(1), unit: 'kg', caption: weightCaption(row, weights) }
      : null;

  const details: ClientsCardDetail[] = [
    { label: 'Goal', value: row.goalPreset === null ? 'Not set' : CLIENTS_GOAL[row.goalPreset] },
    {
      label: 'Last check-in',
      value: row.lastCheckInOn === null ? 'None yet' : clientsDate(row.lastCheckInOn, today),
    },
  ];
  const adherence =
    row.lastCheckInOn === null || row.lastAdherence === null
      ? undefined
      : CLIENTS_ADHERENCE[row.lastAdherence];
  if (adherence !== undefined && adherence !== '') {
    details.push({ label: 'Adherence', value: adherence });
  }
  if (overdue && row.weightKg !== null && !chart) {
    const change = row.weightChangeKg === null ? null : signed(row.weightChangeKg);
    details.push({
      label: 'Weight',
      value: `${kg(row.weightKg)}${change === null ? '' : `, ${change} since start`}`,
    });
  }
  if (
    kind !== null &&
    (kind === 'flag' || kind === 'off' || kind === 'ok') &&
    row.nextDueOn !== null
  ) {
    details.push({ label: 'Next check-in', value: clientsDate(row.nextDueOn, today) });
  }
  details.push(
    row.plan === null
      ? { label: 'Plan', value: 'None yet' }
      : { label: 'Plan', value: `Version ${row.plan.version}`, chip: PLAN[row.plan.status] },
  );

  return {
    strip: kind === null ? null : STRIP[kind],
    sentence: kind === null ? null : sentenceOf(kind, row, today),
    figure,
    chartLatest: overdue && chart && row.weightKg !== null ? kg(row.weightKg) : null,
    details,
  };
};

/** The stage light's family for a client (5.9); null when the role may not read the status. */
export const clientsFamily = (row: RosterRow): Strip['family'] | null =>
  row.status === null ? null : STRIP[clientsKind(row.status)].family;

/**
 * The card's weigh-in series could not be read (5.6): said in the chart's place, at its height, with "Try
 * again". The coordinator's default for fix round 1; the design doc does not draw this state yet.
 */
export const CLIENTS_CARD_WEIGH_INS_FAILED = "Couldn't load weigh-ins.";
