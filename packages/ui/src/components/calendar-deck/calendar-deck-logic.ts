import {
  addMonths,
  clampIso,
  daysInMonth,
  MONTHS,
  parseIso,
  toIso,
  type Iso,
} from '../calendar-math';

/**
 * The Glass Deck calendar's own rules (shared design.md 9.58), on top of the kit's `calendar-math.ts`: the names
 * O118 gives, the helper line (O453), the grid without the neighbouring months' days (O456), where it opens
 * (O454), the steps of earlier and later, the moves in the month and year lists, and where the popover sits.
 */
export type DeckView = 'days' | 'months' | 'years';
export type DeckLayout = 'sheet' | 'pop';

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const parts = (iso: Iso) => {
  const p = parseIso(iso);
  if (p === null) throw new Error(`Calendar: "${iso}" is not a YYYY-MM-DD date`);
  return p;
};

/** "Thursday, 14 March 1991", then ", selected", ", unavailable, after the latest date" or "before the earliest date", ", today". */
export const deckDayName = (
  iso: Iso,
  s: { selected: boolean; today: boolean; min: Iso; max: Iso },
): string => {
  const { y, m, d } = parts(iso);
  const weekday = WEEKDAYS[new Date(Date.UTC(y, m, d)).getUTCDay()] ?? '';
  const side =
    iso > s.max
      ? ', unavailable, after the latest date'
      : iso < s.min
        ? ', unavailable, before the earliest date'
        : '';
  return `${weekday}, ${d} ${MONTHS[m]} ${y}${s.selected ? ', selected' : ''}${side}${s.today ? ', today' : ''}`;
};

/** "March 1991", with ", selected" or ", unavailable". */
export const deckMonthName = (
  y: number,
  m: number,
  s: { selected: boolean; available: boolean },
): string =>
  `${MONTHS[m]} ${y}${s.selected ? ', selected' : ''}${s.available ? '' : ', unavailable'}`;

/** What the panel's polite live region says (9.58 Names; the prototype's region): on open, a view change, a pick. */
export const deckSaid = {
  open: (label: string, y: number, m: number): string =>
    `Choose ${label.toLowerCase()}. ${MONTHS[m] ?? ''} ${y}`,
  view: (view: DeckView, y: number, m: number): string =>
    view === 'days'
      ? `${MONTHS[m] ?? ''} ${y}`
      : view === 'months'
        ? 'Choose a month'
        : 'Choose a year',
  pick: (iso: Iso): string =>
    deckDayName(iso, { selected: true, today: false, min: iso, max: iso }),
};

/** Whole years from `iso` to `today`. */
const ageYears = (iso: Iso, today: Iso): number => {
  const born = parts(iso);
  const now = parts(today);
  const hadBirthday = now.m > born.m || (now.m === born.m && now.d >= born.d);
  return now.y - born.y - (hadBirthday ? 0 : 1);
};

/** The helper line under the field (O453): "12 March 1994 · 32 years old" ("1 year old"; "under 1 year old"). */
export const dateInWordsWithAge = (iso: Iso, today: Iso): string => {
  const { y, m, d } = parts(iso);
  const age = ageYears(iso, today);
  const words = age < 1 ? 'under 1 year old' : age === 1 ? '1 year old' : `${age} years old`;
  return `${d} ${MONTHS[m]} ${y} · ${words}`;
};

/** Six rows of seven, Monday first; a neighbouring month's cell is `null`, drawn empty (O456). */
export const calendarDeckGrid = (y: number, m: number): (Iso | null)[] => {
  const lead = (new Date(Date.UTC(y, m, 1)).getUTCDay() + 6) % 7;
  const days = daysInMonth(y, m);
  return Array.from({ length: 42 }, (_, i) => {
    const d = i - lead + 1;
    return d >= 1 && d <= days ? toIso(y, m, d) : null;
  });
};

/** The day the panel opens on: the chosen date, or today when empty (O454), inside the allowed dates. */
export const calendarDeckTarget = (value: string, today: Iso, min: Iso, max: Iso): Iso =>
  clampIso(parseIso(value) === null ? today : value, min, max);

const monthStart = (iso: Iso) => {
  const { y, m } = parts(iso);
  return toIso(y, m, 1);
};
const monthEnd = (iso: Iso) => {
  const { y, m } = parts(iso);
  return toIso(y, m, daysInMonth(y, m));
};

/**
 * Earlier (-1) or later (1): a month in the days, a year in the months, nothing in the years. `null` when there is
 * nowhere to go, so the button shows at .35 and does nothing.
 */
export const deckStep = (
  view: DeckView,
  focus: Iso,
  dir: -1 | 1,
  min: Iso,
  max: Iso,
): Iso | null => {
  if (view === 'years') return null;
  const next = addMonths(focus, view === 'months' ? 12 * dir : dir);
  if (monthEnd(next) < min || monthStart(next) > max) return null;
  return clampIso(next, min, max);
};

/** A month of `y` is offered when any of its days is allowed. */
export const deckMonthOpen = (y: number, m: number, min: Iso, max: Iso): boolean =>
  toIso(y, m, daysInMonth(y, m)) >= min && toIso(y, m, 1) <= max;

/** The day kept when a month or a year is picked: the same day number where the month has it, inside the range. */
export const deckMoveTo = (focus: Iso, y: number, m: number, min: Iso, max: Iso): Iso =>
  clampIso(toIso(y, m, Math.min(parts(focus).d, daysInMonth(y, m))), min, max);

const GRID_KEYS: Readonly<Record<string, (i: number, last: number) => number>> = {
  ArrowLeft: (i) => i - 1,
  ArrowRight: (i) => i + 1,
  ArrowUp: (i) => i - 4,
  ArrowDown: (i) => i + 4,
  Home: () => 0,
  End: (_, last) => last,
};

/** In the months and years: the choice a key moves to among those that can be picked, or `null`. */
export const gridMove = (open: readonly number[], at: number, key: string): number | null => {
  const rule = GRID_KEYS[key];
  if (rule === undefined) return null;
  const i = open.indexOf(at);
  return open[rule(i, open.length - 1)] ?? null;
};

const GAP = 8;
const SPARE = 16;
const POP_WIDTH = 340;

/**
 * The popover's place in the viewport (9.58): 8 under the field with its start edge on the field's; 8 above when it
 * does not fit below with 16 to spare, and always 16 inside the window's sides. `x` is the panel's left edge (a DOMRect's `x`), whatever the direction.
 */
export const calendarDeckPlace = (
  field: { top: number; bottom: number; x: number; width: number },
  panelHeight: number,
  viewportHeight: number,
  rtl: boolean,
  viewportWidth: number,
): { top: number; x: number; above: boolean } => {
  const above = field.bottom + GAP + panelHeight > viewportHeight - SPARE;
  return {
    top: above ? Math.max(SPARE, field.top - GAP - panelHeight) : field.bottom + GAP,
    x: Math.max(
      SPARE,
      Math.min(
        rtl ? field.x + field.width - POP_WIDTH : field.x,
        viewportWidth - SPARE - POP_WIDTH,
      ),
    ),
    above,
  };
};

/** A sheet on the phone (< 1024), a popover from 1024. */
export const calendarDeckLayout = (viewportWidth: number): DeckLayout =>
  viewportWidth < 1024 ? 'sheet' : 'pop';
