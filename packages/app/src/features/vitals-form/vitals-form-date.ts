import { calendarDateOf, daysAgo, formatShortDate } from '../../lib/format/dates';

const weekday = new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', weekday: 'long' });
const dayMonth = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'UTC',
  day: 'numeric',
  month: 'long',
});

export type VitalsPress = { day: string; at: string };

export const vitalsWhen = (day: string, now: VitalsPress, before: VitalsPress | null) => {
  const isAgain = before?.day === day;
  const pressed = isAgain ? before : now;
  if (pressed.day !== day) return { pressed, when: { recordedOn: day } };
  return { pressed, when: isAgain ? { recordedAt: pressed.at } : {} };
};

export const measuredOnLine = (day: string, now: Date = new Date()): string => {
  const date = calendarDateOf(day);
  if (date === null) throw new Error(`measuredOnLine: expected YYYY-MM-DD, got "${day}"`);
  const ago = daysAgo(day, now);
  if (ago === 0) return 'Today';
  return `${weekday.format(date)}, ${dayMonth.format(date)} · ${ago === 1 ? 'yesterday' : `${ago} days ago`}`;
};

export const olderNote = (
  day: string,
  latestWeightDay: string | undefined,
  firstName: string,
  today: string,
): string | null =>
  latestWeightDay === undefined || day >= latestWeightDay
    ? null
    : `Older than ${firstName}'s latest reading (${formatShortDate(latestWeightDay, today)}). It joins the history at ${formatShortDate(day, today)}, and the current figures stay as they are.`;
