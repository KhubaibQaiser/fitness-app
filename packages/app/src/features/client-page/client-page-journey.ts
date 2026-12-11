import type { ProgressCheckIn, ProgressSeries } from '@gymos/contracts';
import { formatShortDate } from '../../lib/format/dates';
import { journeyEstimate, weighInsOf } from './client-page-chart';
import { dateWords, dayNo, isoOf, type Sentence } from './client-page-view';

/** A point on "The path" rail (shared 9.27): passed, today (the lens dot) or not yet reached (hollow). */
export type RailRow = {
  key: string;
  kind: 'past' | 'now' | 'next';
  date: string;
  line: Sentence;
  /** The quieter second line. */
  more?: string;
};

const kg = (n: number) => `${n.toFixed(1)} kg`;
const QUARTERS = [
  [0.25, 'A quarter of the way'],
  [0.5, 'Halfway'],
  [0.75, 'Three quarters'],
] as const;

/**
 * Journey's "The path" well (design 5.8): the goal's start with the check-ins since, today with where the client
 * stands against the planned path, then the owed or next check-in, each quarter not yet reached and the goal, the
 * last two estimated (only with a weekly pace and the goal not reached). Empty without a goal. Every check-in is
 * History's (O207 item 3), not listed here.
 */
export const journeyRail = (s: ProgressSeries): RailRow[] => {
  const g = s.goal;
  if (g === null) return [];
  const today = s.today;
  const short = (d: number) => formatShortDate(isoOf(d), today);
  const checkIns = s.events.filter(
    (e): e is ProgressCheckIn => e.kind === 'CHECK_IN' && e.goalId === g.id,
  );
  const done = checkIns.filter((c) => c.status === 'COMPLETED').length;
  const skipped = checkIns.filter((c) => c.status === 'SKIPPED').length;
  const rows: RailRow[] = [
    {
      key: 'began',
      kind: 'past',
      date: dateWords(g.startDate, today),
      line: [{ text: 'Goal began', bold: true }, { text: ` at ${kg(g.startWeightKg)}` }],
      ...(done > 0
        ? {
            more: `${done} check-in${done === 1 ? '' : 's'} since${skipped > 0 ? `, ${skipped} skipped` : ''}`,
          }
        : {}),
    },
  ];
  const weighed = weighInsOf(s);
  const latest = weighed.at(-1)?.w ?? null;
  const target = g.targetWeightKg;
  const e = latest === null ? null : journeyEstimate(g, latest, today);
  if (latest !== null) {
    const more =
      weighed.length < 2
        ? 'The first weigh-in. The path ahead is the plan'
        : e === null || target === null
          ? undefined
          : e.hold
            ? `${e.rem === 0 ? 'Right on' : 'Holding near'} the ${kg(target)} goal`
            : `${e.track === 'on' ? 'On' : e.track === 'ahead' ? 'Ahead of' : 'Behind'} the planned ${kg(e.planned)} path`;
    rows.push({
      key: 'now',
      kind: 'now',
      date: 'Today',
      line: [{ text: kg(latest), bold: true }],
      ...(more === undefined ? {} : { more }),
    });
  }
  const due = checkIns.find((c) => c.status === 'DUE');
  if (due !== undefined)
    rows.push({
      key: 'checkin',
      kind: 'next',
      date: dateWords(due.date, today),
      line: [
        {
          text:
            dayNo(due.date) < dayNo(today)
              ? 'Check-in overdue'
              : dayNo(due.date) === dayNo(today)
                ? 'Check-in due'
                : 'Next check-in',
          bold: true,
        },
      ],
    });
  if (latest !== null && target !== null && e !== null && !e.hold && !e.reached) {
    const full = target - g.startWeightKg;
    const prog = full === 0 ? 1 : (latest - g.startWeightKg) / full;
    const weekly = g.expectedWeeklyDeltaKg;
    for (const [r, label] of QUARTERS) {
      if (r <= prog) continue;
      const w = g.startWeightKg + full * r;
      rows.push({
        key: label,
        kind: 'next',
        date: `About ${short(dayNo(today) + Math.round(Math.abs((w - latest) / weekly) * 7))}`,
        line: [{ text: label, bold: true }, { text: ` at ${kg(w)}` }],
      });
    }
    rows.push({
      key: 'goal',
      kind: 'next',
      date: `About ${short(e.projected)}`,
      line: [{ text: 'Goal', bold: true }, { text: ` at ${kg(target)}` }],
      more: 'Estimated. Progress can move this.',
    });
  }
  return rows;
};
