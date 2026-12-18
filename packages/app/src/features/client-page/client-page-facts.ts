import type { ClientDetail, ProgressCheckIn, ProgressSeries, Vitals } from '@gymos/contracts';
import { formatLength, formatWeight, type UnitPrefs } from '@gymos/core/units';
import { ACTIVITY_LEVELS } from '../../lib/activity-levels';
import { formatAdherence } from '../../lib/format/adherence';
import { calendarDateOf } from '../../lib/format/dates';
import { formatBodyWeight, formatHeight } from '../../lib/format/units';
import { CLIENTS_GOAL } from '../clients/clients-copy';
import { currentPlanOf, dateWords } from './client-page-view';

export type DetailRow = {
  label: string;
  value: string;
  /** A measurement's signed change, drawn quieter after the value. */
  change?: string;
  /** What a screen reader says instead of the drawn value (the sign in words). */
  spoken?: string;
  chip?: { label: string; dot: 'filled' | 'hollow' };
};

/** One run of rows in the details well; a labelled run is the measurements sub-group. */
export type DetailGroup = { label?: string; rows: DetailRow[] };

const PLAN_CHIP = {
  PUBLISHED: { label: 'Published', dot: 'filled' },
  DRAFT: { label: 'Draft', dot: 'hollow' },
  NEEDS_REVIEW: { label: 'Needs review', dot: 'hollow' },
} as const;

const NBSP = ' ';
const MINUS = '−';
const oneDecimal = new Intl.NumberFormat('en-PK', { maximumFractionDigits: 1 });
const monthYear = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});
const SEX = { F: 'Female', M: 'Male' } as const;

type Kind = 'length' | 'weight' | 'pct';
const MEASURES: readonly [keyof Vitals, string, Kind][] = [
  ['waistCm', 'Waist', 'length'],
  ['hipCm', 'Hip', 'length'],
  ['chestCm', 'Chest', 'length'],
  ['armCm', 'Arm', 'length'],
  ['armLeftCm', 'Left arm', 'length'],
  ['armRightCm', 'Right arm', 'length'],
  ['thighCm', 'Thigh', 'length'],
  ['thighLeftCm', 'Left thigh', 'length'],
  ['thighRightCm', 'Right thigh', 'length'],
  ['bodyFatPct', 'Body fat', 'pct'],
  ['muscleMassKg', 'Muscle mass', 'weight'],
];

/** A stored reading in the coach's unit, rounded to one decimal there. */
const shown = (n: number, kind: Kind, units: UnitPrefs) =>
  kind === 'length'
    ? formatLength(n, units.length)
    : kind === 'weight'
      ? formatWeight(n, units.weight)
      : { value: Math.round(n * 10) / 10, unit: '%' };

const withUnit = (n: number, unit: string) =>
  `${oneDecimal.format(n)}${unit === '%' ? '' : NBSP}${unit}`;

/** A weigh-in's measures in 5.6's order, "waist 92 cm, body fat 24.1%" (Progress's weigh-in line, 5.10). */
export const measureWords = (v: Partial<Vitals>, units: UnitPrefs): string =>
  MEASURES.flatMap(([key, label, kind]) => {
    const n = v[key];
    if (typeof n !== 'number') return [];
    const s = shown(n, kind, units);
    return [`${label.toLowerCase()} ${withUnit(s.value, s.unit)}`];
  }).join(', ');

/**
 * One measurement, start against latest (display arithmetic on stored values, owner 2026-12-11): the first
 * reading on or after the goal's start and the latest; one reading is shown once, with no change.
 */
const measurementRow = (
  label: string,
  start: number,
  latest: number,
  kind: Kind,
  units: UnitPrefs,
  single: boolean,
): DetailRow => {
  const b = shown(latest, kind, units);
  if (single) return { label, value: withUnit(b.value, b.unit) };
  const a = shown(start, kind, units);
  const d = Math.round((b.value - a.value) * 10) / 10;
  const span = `${oneDecimal.format(a.value)} → ${withUnit(b.value, b.unit)}`;
  const size = oneDecimal.format(Math.abs(d));
  return {
    label,
    value: span,
    change: d === 0 ? '0' : `${d < 0 ? MINUS : '+'}${size}`,
    spoken: `${oneDecimal.format(a.value)} to ${withUnit(b.value, b.unit)}, ${d === 0 ? 'no change' : `${d < 0 ? 'down' : 'up'} ${size}`}`,
  };
};

const measurements = (vitals: readonly Vitals[], since: string | null, units: UnitPrefs) => {
  // Newest first, as GET /v1/clients/{clientId}/vitals sends it.
  const inGoal = vitals.filter((v) => since === null || (v.recordedOn ?? v.recordedAt) >= since);
  return MEASURES.flatMap(([key, label, kind]) => {
    const seen = inGoal.flatMap((v) => {
      const n = v[key];
      return typeof n === 'number' ? [n] : [];
    });
    const latest = seen[0];
    const start = seen.at(-1);
    if (latest === undefined || start === undefined) return [];
    return [measurementRow(label, start, latest, kind, units, seen.length === 1)];
  });
};

/** The 1 to 5 ratings' mean over the current goal's completed check-ins, in the formatter's words (O403) and one decimal. */
const adherenceOverall = (ratings: readonly number[]): string => {
  if (ratings.length === 0) return 'No check-ins yet';
  const mean = ratings.reduce((sum, r) => sum + r, 0) / ratings.length;
  return `${formatAdherence(Math.round(mean))}, ${mean.toFixed(1)} of 5`;
};

/**
 * Full years on the outlet's day; null for a date of birth that is not a real calendar date or is after
 * today, so the well never shows an invented age (`ageYearsFromDob` assumes 30 for the targets instead).
 */
const ageOn = (dob: string, today: string): number | null => {
  const born = calendarDateOf(dob);
  const now = calendarDateOf(today);
  if (born === null || now === null || born > now) return null;
  const before =
    now.getUTCMonth() < born.getUTCMonth() ||
    (now.getUTCMonth() === born.getUTCMonth() && now.getUTCDate() < born.getUTCDate());
  return now.getUTCFullYear() - born.getUTCFullYear() - (before ? 1 : 0);
};

/**
 * The overview's details well at a glance (owner, 2026-12-11), in order: the goal and weights, the
 * measurements, the check-ins, the profile, the plan. A row only when its data exists. Every figure is the
 * API's; the adherence mean and the measurement changes are display arithmetic only.
 */
export const clientPageFacts = (
  d: ClientDetail,
  s: ProgressSeries,
  vitals: readonly Vitals[],
  units: UnitPrefs,
  stepWaits: boolean,
): DetailGroup[] => {
  const today = s.today;
  const g = d.goal;
  const c = d.client;
  const checkIns = s.events.filter((e): e is ProgressCheckIn => e.kind === 'CHECK_IN');
  const current = d.latestWeightKg;

  const goal: DetailRow[] = [];
  if (g !== null) {
    goal.push(
      {
        label: 'Goal',
        value: `${CLIENTS_GOAL[g.preset]}${g.expectedWeeklyDeltaKg === 0 ? '' : `, ${Math.abs(g.expectedWeeklyDeltaKg)} kg a week`}`,
      },
      { label: 'Started on', value: dateWords(g.startDate, today) },
      { label: 'Starting weight', value: formatBodyWeight(g.startWeightKg, units.weight) },
    );
  }
  if (current !== null)
    goal.push({ label: 'Current weight', value: formatBodyWeight(current, units.weight) });
  if (g !== null && g.targetWeightKg !== null)
    goal.push({
      label: 'Target',
      value: `${formatBodyWeight(g.targetWeightKg, units.weight)}${g.targetDate === null ? '' : ` by ${dateWords(g.targetDate, today)}`}`,
    });

  const progress: DetailRow[] = [];
  const mine = g === null ? [] : checkIns.filter((x) => x.goalId === g.id);
  const completed = mine.filter((x) => x.status === 'COMPLETED');
  if (g !== null) {
    progress.push({
      label: 'Adherence',
      value: adherenceOverall(
        completed.flatMap((x) => (x.adherenceRating === null ? [] : [x.adherenceRating])),
      ),
    });
    const due = mine.filter((x) => x.date <= today || x.status === 'COMPLETED').length;
    if (due > 0) progress.push({ label: 'Check-ins', value: `${completed.length} of ${due} done` });
  }
  const done = checkIns.filter((x) => x.status === 'COMPLETED').at(-1);
  if (done !== undefined)
    progress.push({ label: 'Last check-in', value: dateWords(done.date, today) });
  const next = checkIns.find((x) => x.status === 'DUE' && x.date > today);
  // On a calm client the calm line says the next check-in, so the well does not (the owner's edit on v1).
  if (next !== undefined && stepWaits)
    progress.push({ label: 'Next check-in', value: dateWords(next.date, today) });

  const age = c.dob === null ? null : ageOn(c.dob, today);
  if (age !== null) progress.push({ label: 'Age', value: `${age}\u00a0yr` }); // O414, question 1
  if (c.heightCm !== null)
    progress.push({ label: 'Height', value: formatHeight(c.heightCm, units.height) });
  progress.push({ label: 'Sex', value: SEX[c.sex] });
  const activity = ACTIVITY_LEVELS.find((l) => Number(l.value) === c.activityLevel);
  if (activity !== undefined) progress.push({ label: 'Activity', value: activity.label });
  progress.push({ label: 'Client since', value: monthYear.format(Date.parse(c.createdAt)) });

  const plan = currentPlanOf(d.plans);
  if (plan !== undefined && plan.status in PLAN_CHIP)
    progress.push({
      label: 'Plan',
      value: `Version ${plan.version}`,
      chip: PLAN_CHIP[plan.status as keyof typeof PLAN_CHIP],
    });

  const groups: DetailGroup[] = [
    { rows: goal },
    { label: 'Measurements', rows: measurements(vitals, g?.startDate ?? null, units) },
    { rows: progress },
  ];
  return groups.filter((x) => x.rows.length > 0);
};
