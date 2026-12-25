import type { CheckIn, ClientDetail, MacroTargets, WeightUnit } from '@gymos/contracts';
import { formatAdherence, isAdherenceRating } from '../../lib/format/adherence';
import { daysAgo, formatWeekdayDate, NBSP as JOINED } from '../../lib/format/dates';
import { formatBodyWeight, weightText } from '../../lib/format/units';

/**
 * What the check-in shows around the form and the verdict (design.md 5.2 to 5.4, 5.18): the due check-in, the
 * one before, the weigh-ins for the mini trend, the earlier and later check-ins and the next due date, all read
 * from the client's check-ins as the API lists them (newest first) and printed as sent.
 */

const byDate = (a: CheckIn, b: CheckIn) => a.scheduledFor.localeCompare(b.scheduledFor);
const NBSP = ' ';

export type CheckInAround = {
  due: CheckIn | null;
  /** The completed check-in before the one on screen (before the due one on the form). */
  before: CheckIn | null;
  /** Weigh-ins oldest first: up to five before, then the one on screen when it has a weight. */
  weighIns: { date: string; kg: number; isNew: boolean }[];
  earlier: CheckIn | null;
  later: CheckIn | null;
  /** The next due date after the one on screen (the row the server inserts on completion). */
  nextDue: string | null;
  /** The newest completed check-in is on screen: the message well and the "what happens next" line show. */
  latest: boolean;
};

export const checkInAround = (items: readonly CheckIn[], shown: CheckIn | null): CheckInAround => {
  const asc = [...items].sort(byDate);
  const due = asc.find((c) => c.status === 'DUE') ?? null;
  const at = shown?.scheduledFor ?? due?.scheduledFor ?? '9999-12-31';
  const done = asc.filter((c) => c.status === 'COMPLETED');
  const prior = done.filter((c) => c.scheduledFor < at && c.id !== shown?.id);
  const weighed = prior.filter((c) => c.weightKg != null).slice(-5);
  const browse = asc.filter((c) => c.status !== 'DUE');
  const index = shown === null ? -1 : browse.findIndex((c) => c.id === shown.id);
  return {
    due,
    before: prior.at(-1) ?? null,
    weighIns: [
      ...weighed.flatMap((c) =>
        c.weightKg == null ? [] : [{ date: c.scheduledFor, kg: c.weightKg, isNew: false }],
      ),
      ...(shown?.weightKg != null
        ? [{ date: shown.scheduledFor, kg: shown.weightKg, isNew: true }]
        : []),
    ],
    earlier: index > 0 ? (browse[index - 1] ?? null) : null,
    later: index >= 0 ? (browse[index + 1] ?? null) : null,
    nextDue:
      shown === null
        ? null
        : (asc.find((c) => c.status === 'DUE' && c.scheduledFor > shown.scheduledFor)
            ?.scheduledFor ?? null),
    latest: shown !== null && done.at(-1)?.id === shown.id,
  };
};

export const newestCompleted = (items: readonly CheckIn[]): CheckIn | null =>
  items.reduce<CheckIn | null>(
    (newest, row) =>
      row.completedAt !== null && (newest?.completedAt ?? '') < row.completedAt ? row : newest,
    null,
  );

export type WeightBefore = { kg: number; date: string; start: boolean };

export const weightBefore = (
  before: CheckIn | null,
  goal: ClientDetail['goal'],
): WeightBefore | null => {
  if (before?.weightKg != null)
    return { kg: before.weightKg, date: before.scheduledFor, start: false };
  return goal === null ? null : { kg: goal.startWeightKg, date: goal.startDate, start: true };
};

export const sinceWords = (ref: WeightBefore | null): string =>
  ref === null ? '' : ` since ${ref.start ? 'the start, ' : ''}${checkInDate(ref.date)}`;

/** "Mon 30 Nov" */
export const checkInDate = (date: string): string => formatWeekdayDate(date);

/** The adherence word, or null for a rating outside 1 to 5 (an older row). */
export const adherenceWord = (rating: number | null | undefined): string | null =>
  isAdherenceRating(rating) ? formatAdherence(rating) : null;

/** "83.1 kg" as its number and its unit, for the hero's two sizes. */
export const weightParts = (kg: number, unit: WeightUnit): { n: string; u: string } => {
  const [n = '', u = ''] = formatBodyWeight(kg, unit).split(NBSP);
  return { n, u };
};

/** The due line (5.2): "Due Mon 7 Dec, 3 days overdue", or "Due Mon 7 Dec" when it is not late yet. */
export const dueWords = (date: string, now = new Date()): { words: string; late: boolean } => {
  const late = daysAgo(date, now);
  const when = `Due ${checkInDate(date)}`;
  if (late <= 0) return { words: when, late: false };
  return { words: `${when}, ${late} ${late === 1 ? 'day' : 'days'} overdue`, late: true };
};

export type CheckInPlan = { version: number; targets: MacroTargets; nextVersion: number };

/** The published plan's targets and version, and the version Apply drafts. */
export const publishedPlan = (detail: ClientDetail | undefined): CheckInPlan | null => {
  const plans = detail?.plans ?? [];
  const live = plans.find((p) => p.status === 'PUBLISHED');
  if (live === undefined) return null;
  return {
    version: live.version,
    targets: live.targets,
    nextVersion: Math.max(...plans.map((p) => p.version)) + 1,
  };
};

export const goalPaceFor = (
  goal: { id: string; expectedWeeklyDeltaKg: number } | null,
  row: { goalId: string } | undefined,
): number | null =>
  goal !== null && (row === undefined || row.goalId === goal.id)
    ? goal.expectedWeeklyDeltaKg
    : null;

const whole = new Intl.NumberFormat('en-PK', { maximumFractionDigits: 0 });

/** "2,106 kcal", "165 g": the plan's figures as sent. */
export const targetRows = (t: MacroTargets) => [
  { k: 'Calories', v: `${whole.format(t.kcal)} kcal` },
  { k: 'Protein', v: `${whole.format(t.proteinG)} g` },
  { k: 'Fat', v: `${whole.format(t.fatG)} g` },
  { k: 'Carbs', v: `${whole.format(t.carbsG)} g` },
];

/** "−0.50 kg a week", two decimals, as the goal stores it. */
export const plannedPace = (kgPerWeek: number, unit: WeightUnit): string =>
  `${kgPerWeek < 0 ? '−' : kgPerWeek > 0 ? '+' : ''}${weightText(Math.abs(kgPerWeek), { weight: unit }, 2).replace(' ', JOINED)} a week`;
