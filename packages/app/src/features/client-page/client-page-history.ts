import type { ProgressCheckIn, ProgressSeries } from '@gymos/contracts';
import { formatWeight, type UnitPrefs } from '@gymos/core/units';
import { CLIENTS_ADHERENCE } from '../clients/clients-copy';
import { dateWords, dayNo } from './client-page-view';

/** A verdict in words (design 5.10). */
const VERDICT: Record<NonNullable<ProgressCheckIn['verdict']>, string> = {
  HOLD: 'On track',
  INSUFFICIENT_DATA: 'Need more data',
  ADHERENCE_FOCUS: 'Adherence focus',
  PLATEAU_PROTOCOL: 'Plateau',
  ADJUST_TARGETS: 'Targets adjusted',
  REFER_REVIEW: 'Needs review',
};

/** One history row (design 5.10, shared 9.27). */
export type HistoryRow = {
  key: string;
  date: string;
  /** "83.1 kg" in the coach's unit, or null without a weight. */
  weight: string | null;
  /** Against the previous weighed check-in, "−0.5", one decimal in the coach's unit. */
  change: string | null;
  /** The state, then the adherence in lower case. */
  state: string;
  tone: 'flag' | 'over' | null;
  icon: 'flag' | 'clock' | null;
  /** The check-in form for an owed one; the check-in's own screen for the rest. */
  href: string;
};

const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;
const MINUS = '−';

const checkInsOf = (s: ProgressSeries) =>
  s.events.filter((e): e is ProgressCheckIn => e.kind === 'CHECK_IN');

/**
 * The check-ins well's rows (design 5.10): the owed check-ins (due today or earlier) first, then every completed
 * and skipped one, each newest first. A check-in not yet due is not history; the calm line and the details say it.
 */
export const historyRows = (
  s: ProgressSeries,
  clientId: string,
  units: UnitPrefs,
): HistoryRow[] => {
  const today = dayNo(s.today);
  // Newest first by date, the id as the tie-break: the series' own order is not relied on.
  const all = checkInsOf(s).sort((a, b) =>
    a.date === b.date ? (a.id < b.id ? 1 : -1) : a.date < b.date ? 1 : -1,
  );
  const owed = all.filter((c) => c.status === 'DUE' && dayNo(c.date) <= today);
  const done = all.filter((c) => c.status !== 'DUE');
  const base = `/clients/${clientId}`;
  return [...owed, ...done].map((c) => {
    const w = c.weightKg === null ? null : formatWeight(c.weightKg, units.weight);
    const d = c.changeKg === null ? null : formatWeight(Math.abs(c.changeKg), units.weight).value;
    const adherence =
      c.adherenceRating === null
        ? ''
        : `, ${(CLIENTS_ADHERENCE[c.adherenceRating] ?? '').toLowerCase()}`;
    const late = today - dayNo(c.date);
    const owedRow = c.status === 'DUE';
    const flagged = !owedRow && c.verdict === 'REFER_REVIEW';
    const state = owedRow
      ? late > 0
        ? `Overdue by ${plural(late, 'day')}`
        : 'Due today'
      : c.status === 'SKIPPED'
        ? 'Skipped'
        : c.verdict === null
          ? 'Completed'
          : VERDICT[c.verdict];
    return {
      key: c.id,
      date: dateWords(c.date, s.today),
      weight: w === null ? null : `${w.value.toFixed(1)} ${w.unit}`,
      change:
        d === null || c.changeKg === null
          ? null
          : d === 0
            ? '0.0'
            : `${c.changeKg < 0 ? MINUS : '+'}${d.toFixed(1)}`,
      state: owedRow ? state : `${state}${adherence}`,
      tone: owedRow ? 'over' : flagged ? 'flag' : null,
      icon: owedRow ? 'clock' : flagged ? 'flag' : null,
      href: owedRow ? `${base}/check-in` : `${base}/check-ins/${c.id}`,
    };
  });
};

/** History's empty note line (design 5.10). */
export const historyEmptyLine = (s: ProgressSeries): string => {
  const next = checkInsOf(s).find((c) => c.status === 'DUE');
  if (next !== undefined) return `The first is due ${dateWords(next.date, s.today, true)}.`;
  return s.goal === null
    ? 'Check-ins begin once a goal is set.'
    : 'The first one starts the record.';
};
