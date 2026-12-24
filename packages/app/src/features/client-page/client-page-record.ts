import type { ProgressCheckIn, ProgressSeries } from '@gymos/contracts';
import type { UnitPrefs } from '@gymos/core/units';
import { formatAdherence } from '../../lib/format/adherence';
import { formatShortDate } from '../../lib/format/dates';
import { weightText } from '../../lib/format/units';
import { checkInVerdictView } from '../check-in-deck/check-in-verdict';
import type { CheckInWords } from '../check-in-deck/weight-progress-words';
import { measureWords } from './client-page-facts';
import {
  changeText,
  checkInsOf,
  plannedByNow,
  projectedDay,
  verdictText,
  weekdayDate,
} from './client-page-progress';
import { dateWords, dayNo, isoOf } from './client-page-view';

/** The record opens on its twelve newest check-ins (O403, open point 30). */
export const RECORD_CUT = 12;

/** What an open check-in row says (5.10). */
export type RecordBody = {
  skipped: string | null;
  reason: CheckInWords | null;
  note: string | null;
  /** Neither a reason nor a note: "No note was written for this check-in." */
  none: boolean;
};

/** One line of the record (5.10), top to bottom. Only a check-in row is a button and opens. */
export type RecordRow =
  | { kind: 'future'; key: string; date: string; weight: string | null; line: string }
  | { kind: 'today'; key: string; date: string; planned: string | null }
  | { kind: 'owed'; key: string; date: string; line: string; href: string }
  | {
      kind: 'check';
      key: string;
      id: string;
      date: string;
      weight: string | null;
      change: string | null;
      line: string;
      flagged: boolean;
      body: RecordBody;
      href: string;
    }
  | { kind: 'weigh'; key: string; date: string; weight: string | null; line: string }
  | { kind: 'plan'; key: string; date: string; line: string };

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
/** On one day: check-ins, then weigh-ins, then plan versions (the file's order). */
const ORDER = { CHECK_IN: 0, VITALS: 1, PLAN_PUBLISHED: 2 } as const;

/** The verdict's reason in the check-in doc's words (5.14) and the coach's unit, from the stored reasons; null without them. */
const reasonOf = (c: ProgressCheckIn, units: UnitPrefs): CheckInWords | null => {
  if (c.verdict === null || c.verdictReasons === null) return null;
  const body = checkInVerdictView(
    { type: c.verdict, confidence: 0, reasons: [], reasonData: c.verdictReasons },
    null,
    { unit: units.weight, goalWeeklyKg: null },
  ).body;
  return body.length === 0 ? null : body.flat();
};

/**
 * Progress's record (design 5.10, the file's `rowsHTML()` and `count()`): the future rows, today's rule, the owed
 * check-in, then the check-ins newest first, and with `everything` the other weigh-ins and plan versions among them.
 * Until `all`, only the twelve newest check-ins; `hidden` is how many wait behind "Show {n} more". `empty` is the
 * empty note's line when there is no check-in and none owed.
 */
export const progressRecord = (
  s: ProgressSeries,
  clientId: string,
  units: UnitPrefs,
  everything: boolean,
  all: boolean,
) => {
  const today = dayNo(s.today);
  const cis = checkInsOf(s);
  const past = cis.filter((c) => c.status !== 'DUE');
  const due = cis.find((c) => c.status === 'DUE');
  const others = s.events.filter((e) => e.kind !== 'CHECK_IN');
  const g = s.goal;
  const rows: RecordRow[] = [];
  const projected = projectedDay(s);
  if (projected !== null && g?.targetWeightKg != null)
    rows.push({
      kind: 'future',
      key: 'goal',
      date: `About ${formatShortDate(isoOf(projected), s.today)}`,
      weight: weightText(g.targetWeightKg, units),
      line: 'Goal. Estimated; it can move.',
    });
  if (due !== undefined && dayNo(due.date) > today)
    rows.push({
      kind: 'future',
      key: 'next',
      date: dateWords(due.date, s.today),
      weight: null,
      line: 'Next check-in',
    });
  const planned = plannedByNow(s);
  rows.push({
    kind: 'today',
    key: 'today',
    date: `Today, ${weekdayDate(s.today, s.today)}`,
    planned: planned === null ? null : weightText(planned, units),
  });
  const owed = due !== undefined && dayNo(due.date) <= today;
  if (owed) {
    const late = today - dayNo(due.date);
    rows.push({
      kind: 'owed',
      key: due.id,
      date: late > 0 ? dateWords(due.date, s.today) : 'Check-in',
      line: late > 0 ? `Overdue by ${plural(late, 'day')}` : 'Due today',
      href: `/clients/${clientId}/check-in`,
    });
  }
  const entries = [...past, ...(everything ? others : [])].sort((a, b) =>
    a.date === b.date ? ORDER[a.kind] - ORDER[b.kind] : a.date < b.date ? 1 : -1,
  );
  let shown = 0;
  let hidden = 0;
  for (const e of entries) {
    if (!all && shown >= RECORD_CUT) {
      if (e.kind === 'CHECK_IN') hidden += 1;
      continue;
    }
    const date = dateWords(e.date, s.today);
    if (e.kind === 'VITALS') {
      const measures = measureWords(e, units);
      rows.push({
        kind: 'weigh',
        key: e.id,
        date,
        weight: e.weightKg === null ? null : weightText(e.weightKg, units),
        line: `Weigh-in logged${measures === '' ? '' : `, ${measures}`}`,
      });
    } else if (e.kind === 'PLAN_PUBLISHED')
      rows.push({ kind: 'plan', key: e.id, date, line: `Plan version ${e.version} published` });
    else {
      shown += 1;
      const skipped = e.status === 'SKIPPED';
      const reason = reasonOf(e, units);
      const note = e.coachNotes === null || e.coachNotes.trim() === '' ? null : e.coachNotes;
      rows.push({
        kind: 'check',
        key: e.id,
        id: e.id,
        date,
        weight: skipped || e.weightKg === null ? null : weightText(e.weightKg, units),
        change: skipped || e.changeKg === null ? null : changeText(e.changeKg, units),
        line: `${verdictText(e)}${e.adherenceRating === null ? '' : `, ${formatAdherence(e.adherenceRating).toLowerCase()}`}`,
        flagged: !skipped && e.verdict === 'REFER_REVIEW',
        body: {
          skipped: skipped
            ? `No weight or adherence was recorded for the week of ${weekdayDate(e.date, s.today)}.`
            : null,
          reason,
          note,
          none: !skipped && reason === null && note === null,
        },
        href: `/clients/${clientId}/check-ins/${e.id}`,
      });
    }
  }
  const done = past.filter((c) => c.status === 'COMPLETED').length;
  const skippedN = past.length - done;
  const count =
    past.length === 0
      ? 'No check-ins yet'
      : `${plural(done, 'check-in')}${skippedN > 0 ? `, ${skippedN} skipped` : ''}${everything && others.length > 0 ? `, ${plural(others.length, 'other entry', 'other entries')}` : ''}`;
  const empty =
    past.length > 0 || owed
      ? null
      : due !== undefined
        ? `The first is due ${dateWords(due.date, s.today, true)}. Each one adds a point to this path.`
        : 'The first one starts the record.';
  return { rows, count, hidden, empty };
};
