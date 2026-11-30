/**
 * The kit calendar's date logic (owner ruling on F5b Q1). Dates are calendar dates as `YYYY-MM-DD`
 * strings, compared as strings, built through UTC so no time zone can shift a date of birth.
 */
export type Iso = string;

export const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
/** Monday first, as the mock draws it. */
export const WEEKDAY_INITIALS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'] as const;

const pad = (n: number, width = 2) => String(n).padStart(width, '0');

/** Any year, month (0-based) and day, normalised: 31 Feb becomes 3 Mar. */
export const toIso = (y: number, m: number, d: number): Iso => {
  const date = new Date(Date.UTC(y, m, d));
  return `${pad(date.getUTCFullYear(), 4)}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
};

export const parseIso = (iso: string): { y: number; m: number; d: number } | null => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) return null;
  const [y, m, d] = [Number(match[1]), Number(match[2]) - 1, Number(match[3])];
  return toIso(y, m, d) === iso ? { y, m, d } : null;
};

const parts = (iso: Iso) => {
  const p = parseIso(iso);
  if (p === null) throw new Error(`Calendar: "${iso}" is not a YYYY-MM-DD date`);
  return p;
};

/** Today on the device's own calendar (a date of birth is local, never UTC-shifted). */
export const todayIso = (now: Date = new Date()): Iso =>
  toIso(now.getFullYear(), now.getMonth(), now.getDate());

export const daysInMonth = (y: number, m: number): number =>
  new Date(Date.UTC(y, m + 1, 0)).getUTCDate();

export const addDays = (iso: Iso, n: number): Iso => {
  const { y, m, d } = parts(iso);
  return toIso(y, m, d + n);
};

/** Whole months, keeping the day where the month has it: 31 Jan + 1 month is 28 or 29 Feb. */
export const addMonths = (iso: Iso, n: number): Iso => {
  const { y, m, d } = parts(iso);
  const first = parts(toIso(y, m + n, 1));
  return toIso(first.y, first.m, Math.min(d, daysInMonth(first.y, first.m)));
};

export const addYears = (iso: Iso, n: number): Iso => addMonths(iso, n * 12);

export const clampIso = (iso: Iso, min: Iso, max: Iso): Iso =>
  iso < min ? min : iso > max ? max : iso;

export const isAvailable = (iso: Iso, min: Iso, max: Iso): boolean => iso >= min && iso <= max;

/** The 42 days of a month's grid, Monday first, with the days of the months around it. */
export const monthGrid = (y: number, m: number): Iso[] => {
  const lead = (new Date(Date.UTC(y, m, 1)).getUTCDay() + 6) % 7;
  return Array.from({ length: 42 }, (_, i) => toIso(y, m, 1 - lead + i));
};

/** A month is offered when any of its days is inside the range. */
export const monthAvailable = (y: number, m: number, min: Iso, max: Iso): boolean =>
  toIso(y, m, daysInMonth(y, m)) >= min && toIso(y, m, 1) <= max;

/**
 * Whether Previous and Next can move: by month in the day view, by year in the month view, so at the
 * range edge Next year never moves just a month (review non-blocking 9).
 */
export const navBounds = (
  view: 'days' | 'month' | 'year',
  focus: Iso,
  min: Iso,
  max: Iso,
): { canPrev: boolean; canNext: boolean } => {
  const { y, m } = parts(focus);
  return view === 'month'
    ? { canPrev: toIso(y - 1, 11, 31) >= min, canNext: toIso(y + 1, 0, 1) <= max }
    : { canPrev: toIso(y, m, 1) > min, canNext: toIso(y, m, daysInMonth(y, m)) < max };
};

/** The year list runs from the earliest allowed year to the latest (fix (a): not a fixed start). */
export const yearRange = (min: Iso, max: Iso): number[] => {
  const [first, last] = [parts(min).y, parts(max).y];
  return Array.from({ length: last - first + 1 }, (_, i) => first + i);
};

/** Without a `minDate`, a date field reaches about 120 years back, enough for any date of birth. */
export const DEFAULT_YEARS_BACK = 120;
/** Without a `maxDate`, it reaches 10 years ahead. */
export const DEFAULT_YEARS_AHEAD = 10;

export const rangeFor = (
  today: Iso,
  minDate: Iso | undefined,
  maxDate: Iso | undefined,
): { min: Iso; max: Iso } => ({
  min: minDate ?? toIso(parts(today).y - DEFAULT_YEARS_BACK, 0, 1),
  max: maxDate ?? toIso(parts(today).y + DEFAULT_YEARS_AHEAD, 11, 31),
});

/** "Thursday, 14 March 1991, today, selected" — or ", unavailable" outside the range. */
export const dayLabel = (
  iso: Iso,
  state: { today: boolean; selected: boolean; available: boolean },
): string => {
  const { y, m, d } = parts(iso);
  const weekday = WEEKDAYS[new Date(Date.UTC(y, m, d)).getUTCDay()] ?? '';
  return `${weekday}, ${d} ${MONTHS[m]} ${y}${state.available ? '' : ', unavailable'}${state.today ? ', today' : ''}${state.selected ? ', selected' : ''}`;
};

/** The field's value: "14 Mar 1991". */
export const shortDate = (iso: Iso): string => {
  const { y, m, d } = parts(iso);
  return `${d} ${MONTHS[m]?.slice(0, 3) ?? ''} ${y}`;
};

export type CalendarKey =
  'ArrowLeft' | 'ArrowRight' | 'ArrowUp' | 'ArrowDown' | 'PageUp' | 'PageDown' | 'Home' | 'End';

/**
 * Where a key moves the focused day. Arrows follow the visual direction (left is earlier in LTR, later in
 * RTL); Page keys move a month, or a year with Shift; Home and End go to the week's start and end. The
 * result stays inside the range, so unavailable days are never focused.
 */
export const moveFocus = (
  iso: Iso,
  key: CalendarKey,
  opts: { shift: boolean; rtl: boolean; min: Iso; max: Iso },
): Iso => {
  const { y, m, d } = parts(iso);
  const weekday = (new Date(Date.UTC(y, m, d)).getUTCDay() + 6) % 7;
  const back = opts.rtl ? 1 : -1;
  const next = ((): Iso => {
    switch (key) {
      case 'ArrowLeft':
        return addDays(iso, back);
      case 'ArrowRight':
        return addDays(iso, -back);
      case 'ArrowUp':
        return addDays(iso, -7);
      case 'ArrowDown':
        return addDays(iso, 7);
      case 'PageUp':
        return opts.shift ? addYears(iso, -1) : addMonths(iso, -1);
      case 'PageDown':
        return opts.shift ? addYears(iso, 1) : addMonths(iso, 1);
      case 'Home':
        return addDays(iso, -weekday);
      case 'End':
        return addDays(iso, 6 - weekday);
    }
  })();
  return clampIso(next, opts.min, opts.max);
};

export const isCalendarKey = (key: string): key is CalendarKey =>
  ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End'].includes(
    key,
  );
