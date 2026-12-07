import type { GdIconName } from '@gymos/ui';
import type { DeckClient, DeckKind } from './today-deck-data';
import type { DeckFilter } from './today-deck-queue';

/** Today's words (design.md 3.6, 4.2, 4.3, 4.7, 7). */

type KindCopy = {
  icon: GdIconName;
  strip: string;
  action: string;
  /** The strip's text colour token. */
  color: 'flag' | 'over' | 'draft' | 'ink2';
  /** The stage light behind the card. */
  light: 'flag' | 'over' | 'draft';
  /** The chart's end dot. */
  dot: 'flag' | 'over' | 'draft' | 'ink2';
  /** The list row's status icon and colour (shared 9.16). */
  row: 'flag' | 'overdue' | 'due' | 'new';
};

export const KIND_COPY: Readonly<Record<DeckKind, KindCopy>> = {
  flag: {
    icon: 'flag',
    strip: 'Red flag',
    action: 'Review check-in',
    color: 'flag',
    light: 'flag',
    dot: 'flag',
    row: 'flag',
  },
  overdue: {
    icon: 'clock',
    strip: 'Check-in overdue',
    action: 'Start check-in',
    color: 'over',
    light: 'over',
    dot: 'over',
    row: 'overdue',
  },
  draft: {
    icon: 'doc',
    strip: 'Draft plan',
    action: 'Review draft',
    color: 'draft',
    light: 'draft',
    dot: 'draft',
    row: 'new',
  },
  due: {
    icon: 'clock',
    strip: 'Check-in due today',
    action: 'Start check-in',
    color: 'ink2',
    light: 'draft',
    dot: 'ink2',
    row: 'due',
  },
  blocked: {
    icon: 'alert',
    strip: 'Plan blocked',
    action: 'Review plan',
    color: 'over',
    light: 'over',
    dot: 'over',
    row: 'new',
  },
};

export const FILTER_LABEL: Readonly<Record<DeckFilter, string>> = {
  all: 'All',
  overdue: 'Overdue',
  draft: 'Drafts',
  flag: 'Flags',
};

const EMPTY_TITLE: Readonly<Record<Exclude<DeckFilter, 'all'>, string>> = {
  overdue: 'No overdue check-ins left',
  draft: 'No drafts left',
  flag: 'No red flags left',
};

export const emptyFilterNote = (filter: Exclude<DeckFilter, 'all'>, left: number) => ({
  title: EMPTY_TITLE[filter],
  line: left === 1 ? '1 other still needs you.' : `${left} others still need you.`,
  action: `Show all ${left}`,
});

/** Filter counts in full up to 999, then thousands with one decimal, cut, as the ring writes them (4.6). */
export const countText = (n: number): string =>
  n > 999 ? `${(Math.floor(n / 100) / 10).toFixed(1)}k` : String(n);

export const tokenName = (c: DeckClient, done: boolean): string =>
  done
    ? `${c.name}. Done`
    : c.days === null
      ? `${c.name}. ${KIND_COPY[c.kind].strip}`
      : `${c.name}. ${KIND_COPY[c.kind].strip}, waiting ${c.days} ${c.days === 1 ? 'day' : 'days'}`;

export const moreName = (n: number) => `${n} more clients. Open Clients`;
export const turnName = (name: string, back: boolean) =>
  back
    ? `Turn back to the summary for ${name}`
    : `Turn the card over: earlier weigh-ins, notes and plan for ${name}`;

export const SAY = {
  done: (name: string, next: string | null) =>
    next === null ? `${name} done. Today is clear.` : `${name} done. Next: ${next}.`,
  skipped: (next: string) => `Skipped. Next: ${next}.`,
  back: (name: string) => `Back to ${name}.`,
  up: (name: string) => `${name} is up.`,
  turned: (name: string, back: boolean) =>
    back ? `${name}: earlier weigh-ins, notes and plan.` : `${name}: summary.`,
  clear: 'Today is clear.',
} as const;

export const SKIP_NAME = 'Skip: send this client to the back of the queue';

export const ERROR_COPY = {
  title: "Can't load today",
  network: 'Check your connection, then try again.',
  server: 'GymOS is having trouble. Try again in a minute.',
  action: 'Try again',
  offline: 'Offline. Showing the last update.',
} as const;

export const HERO_LINE = 'Today is clear.';
export const nextCheckIn = (date: string) => `Next check-in ${date}.`;
