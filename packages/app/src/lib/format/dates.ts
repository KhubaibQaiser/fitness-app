/**
 * The one date and time formatter (F2). Two kinds of value come from the API:
 * - a calendar date, `YYYY-MM-DD`: formatted in UTC, so it never shifts a day in any time zone (bug 4);
 * - an instant, ISO 8601 with `T` and an offset: formatted in the device's time zone.
 * Anything else throws. No ISO dates and no `toLocaleString()` defaults reach the UI (bug 18).
 */

const LOCALE = 'en-PK';
const DAY_MS = 86_400_000;
const NBSP = ' ';

const DATE_ONLY = /^(\d{4})-(\d{2})-(\d{2})$/;
const INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})$/;

// Hoisted: building an Intl formatter is the slow part, so each format has one per zone.
const formatters = (timeZone: 'UTC' | undefined) => ({
  dayMonth: new Intl.DateTimeFormat(LOCALE, { timeZone, day: 'numeric', month: 'short' }),
  dayMonthYear: new Intl.DateTimeFormat(LOCALE, {
    timeZone,
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }),
  weekday: new Intl.DateTimeFormat(LOCALE, {
    timeZone,
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  }),
});
const calendar = formatters('UTC');
const local = formatters(undefined);
const time = new Intl.DateTimeFormat(LOCALE, { hour: 'numeric', minute: '2-digit', hour12: true });

type Parsed = { date: Date; dateOnly: boolean };

const parseDateOnly = (value: string): Date | null => {
  const match = DATE_ONLY.exec(value);
  if (match === null) return null;
  const [, y, m, d] = match.map(Number) as [number, number, number, number];
  const date = new Date(Date.UTC(y, m - 1, d));
  // Date.UTC rolls 2026-02-30 into March; a real calendar date round-trips.
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) {
    throw new Error(`Not a calendar date: "${value}"`);
  }
  return date;
};

const parse = (value: string): Parsed => {
  const dateOnly = parseDateOnly(value);
  if (dateOnly !== null) return { date: dateOnly, dateOnly: true };
  const date = new Date(value);
  if (!INSTANT.test(value) || Number.isNaN(date.getTime())) {
    throw new Error(`Expected YYYY-MM-DD or an ISO 8601 instant with an offset, got "${value}"`);
  }
  return { date, dateOnly: false };
};

const partsOf = (formatter: Intl.DateTimeFormat, date: Date) => {
  const parts: Partial<Record<Intl.DateTimeFormatPartTypes, string>> = {};
  for (const part of formatter.formatToParts(date)) parts[part.type] = part.value;
  return parts;
};

// Today's ICU prints "Sept" for en-PK and en-GB; the approved samples use three letters ("16 Sep").
const month = (value: string | undefined) => (value === 'Sept' ? 'Sep' : value);

const pick = ({ date, dateOnly }: Parsed) => ({ date, set: dateOnly ? calendar : local });

/** "6 Aug" */
export const formatDate = (value: string): string => {
  const { date, set } = pick(parse(value));
  const p = partsOf(set.dayMonth, date);
  return `${p.day} ${month(p.month)}`;
};

/** "24 Jan 2027", for dates outside the current year (goal dates, history). */
export const formatDateWithYear = (value: string): string => {
  const { date, set } = pick(parse(value));
  const p = partsOf(set.dayMonthYear, date);
  return `${p.day} ${month(p.month)} ${p.year}`;
};

/** "Thu 30 Jul" */
export const formatWeekdayDate = (value: string): string => {
  const { date, set } = pick(parse(value));
  const p = partsOf(set.weekday, date);
  return `${p.weekday} ${p.day} ${month(p.month)}`;
};

/** "10:48 pm", in the device's time zone. A calendar date has no time, so it throws. */
export const formatTime = (value: string): string => {
  const parsed = parse(value);
  if (parsed.dateOnly) throw new Error(`A calendar date has no time: "${value}"`);
  const p = partsOf(time, parsed.date);
  return `${p.hour}:${p.minute}${NBSP}${p.dayPeriod?.toLowerCase()}`;
};

const localDay = (date: Date) =>
  Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / DAY_MS;

/** Whole calendar days from `value` to today, on the device's calendar (negative is in the future). */
export const daysAgo = (value: string, now: Date = new Date()): number => {
  const { date, dateOnly } = parse(value);
  return localDay(now) - (dateOnly ? date.getTime() / DAY_MS : localDay(date));
};

const days = (n: number) => `${n}${NBSP}d`;

/** "today", "109 d ago", "in 3 d" */
export const formatDaysAgo = (value: string, now: Date = new Date()): string => {
  const n = daysAgo(value, now);
  if (n === 0) return 'today';
  return n > 0 ? `${days(n)} ago` : `in ${days(-n)}`;
};

/** "6 Aug · 109 d ago" */
export const formatDateAgo = (value: string, now: Date = new Date()): string =>
  `${formatDate(value)} · ${formatDaysAgo(value, now)}`;

/** Relative time of an instant: "just now", "5 min ago", "3 h ago", then whole calendar days. */
export const formatRelativeTime = (value: string, now: Date = new Date()): string => {
  const parsed = parse(value);
  if (parsed.dateOnly) return formatDaysAgo(value, now);
  const minutes = Math.round((now.getTime() - parsed.date.getTime()) / 60_000);
  const abs = Math.abs(minutes);
  const say = (amount: string) => (minutes >= 0 ? `${amount} ago` : `in ${amount}`);
  if (abs < 1) return 'just now';
  if (abs < 60) return say(`${abs}${NBSP}min`);
  if (abs < 24 * 60) return say(`${Math.floor(abs / 60)}${NBSP}h`);
  return formatDaysAgo(value, now);
};
