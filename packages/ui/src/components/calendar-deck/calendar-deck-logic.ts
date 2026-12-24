import {
  addMonths,
  clampIso,
  daysInMonth,
  MONTHS,
  parseIso,
  toIso,
  type Iso,
} from '../calendar-math';

export type DeckView = 'days' | 'months' | 'years';
export type DeckLayout = 'sheet' | 'pop';

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const parts = (iso: Iso) => {
  const p = parseIso(iso);
  if (p === null) throw new Error(`Calendar: "${iso}" is not a YYYY-MM-DD date`);
  return p;
};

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

export const deckMonthName = (
  y: number,
  m: number,
  s: { selected: boolean; available: boolean },
): string =>
  `${MONTHS[m]} ${y}${s.selected ? ', selected' : ''}${s.available ? '' : ', unavailable'}`;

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

const ageYears = (iso: Iso, today: Iso): number => {
  const born = parts(iso);
  const now = parts(today);
  const hadBirthday = now.m > born.m || (now.m === born.m && now.d >= born.d);
  return now.y - born.y - (hadBirthday ? 0 : 1);
};

export const dateInWordsWithAge = (iso: Iso, today: Iso): string => {
  const { y, m, d } = parts(iso);
  const age = ageYears(iso, today);
  const words = age < 1 ? 'under 1 year old' : age === 1 ? '1 year old' : `${age} years old`;
  return `${d} ${MONTHS[m]} ${y} · ${words}`;
};

export const calendarDeckGrid = (y: number, m: number): (Iso | null)[] => {
  const lead = (new Date(Date.UTC(y, m, 1)).getUTCDay() + 6) % 7;
  const days = daysInMonth(y, m);
  return Array.from({ length: 42 }, (_, i) => {
    const d = i - lead + 1;
    return d >= 1 && d <= days ? toIso(y, m, d) : null;
  });
};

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

export const deckMonthOpen = (y: number, m: number, min: Iso, max: Iso): boolean =>
  toIso(y, m, daysInMonth(y, m)) >= min && toIso(y, m, 1) <= max;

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

export const gridMove = (open: readonly number[], at: number, key: string): number | null => {
  const rule = GRID_KEYS[key];
  if (rule === undefined) return null;
  const i = open.indexOf(at);
  return open[rule(i, open.length - 1)] ?? null;
};

const GAP = 8;
const SPARE = 16;
const POP_WIDTH = 340;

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

export const calendarDeckLayout = (viewportWidth: number): DeckLayout =>
  viewportWidth < 1024 ? 'sheet' : 'pop';
