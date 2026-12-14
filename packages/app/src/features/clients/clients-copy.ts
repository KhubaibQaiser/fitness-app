import type { RosterRow, RosterStatus } from '@gymos/contracts';
import type { GdIconName, GdRowKind } from '@gymos/ui';

/** The Clients screen's words (clients/design.md 5.2 to 5.4, 5.7, 5.10, 6, 9.2). */

export type ClientsShow = 'all' | 'attention' | 'new' | 'onTrack';
export type ClientsSort = 'status' | 'name';

/** The chips in order (5.2); `count` is the field of the server's counts. */
export const CLIENTS_CHIPS = [
  { key: 'all', label: 'All', count: 'all' },
  { key: 'attention', label: 'Needs you', count: 'attention' },
  { key: 'new', label: 'New', count: 'new' },
  { key: 'onTrack', label: 'On track', count: 'onTrack' },
] as const satisfies readonly { key: ClientsShow; label: string; count: string }[];

export const CLIENTS_SORT: Readonly<Record<ClientsSort, string>> = {
  status: 'Most urgent first',
  name: 'Name, A to Z',
};

export const CLIENTS_GOAL: Readonly<Record<NonNullable<RosterRow['goalPreset']>, string>> = {
  LOSE: 'Lose weight',
  GAIN: 'Gain weight',
  MAINTAIN: 'Maintain',
  RECOMP: 'Recomposition',
};

/** `lastAdherence` 1 to 5 in words (5.7); index 0 is unused. */
export const CLIENTS_ADHERENCE = [
  '',
  'Off plan',
  'Mostly off plan',
  'Partly on plan',
  'Mostly on plan',
  'Fully on plan',
] as const;

export const CLIENTS_WORDS = {
  title: 'Clients',
  newClient: 'New client',
  chips: 'Show',
  end: 'End of the list',
  moreFailed: "Couldn't load more.",
  retry: 'Try again',
  backToClients: 'Back to clients.',
} as const;

const STATUS: Readonly<Record<GdRowKind, { line: string; scrub: string }>> = {
  flag: { line: 'Red flag', scrub: 'Red flag' },
  overdue: { line: 'Check-in overdue', scrub: 'Overdue' },
  off: { line: 'Off track', scrub: 'Off track' },
  due: { line: 'Check-in due today', scrub: 'Due' },
  new: { line: 'New client', scrub: 'New' },
  ok: { line: 'On track', scrub: 'On track' },
};

const KIND_OF: Readonly<Record<string, GdRowKind>> = {
  RED_FLAG: 'flag',
  CHECKIN_OVERDUE: 'overdue',
  OFF_TRACK: 'off',
  CHECKIN_DUE: 'due',
  NEW_CLIENT: 'new',
};

/** The row kind of a status; a reason code the design does not word is a fault, not a guess. */
export const clientsKind = (status: RosterStatus): GdRowKind => {
  if (status.code === null) return 'ok';
  const kind = KIND_OF[status.code];
  if (kind === undefined) throw new Error(`clients: no words for status code ${status.code}`);
  return kind;
};

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
const MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;
const NEAR: Readonly<Record<number, string>> = { [-1]: 'Yesterday', 0: 'Today', 1: 'Tomorrow' };
const DAY_MS = 86_400_000;

/** A YYYY-MM-DD day as a UTC instant, so no time zone can move it. */
const dayOf = (iso: string): Date => {
  const date = /^\d{4}-\d{2}-\d{2}$/.test(iso) ? new Date(`${iso}T00:00:00Z`) : null;
  if (date === null || Number.isNaN(date.getTime())) {
    throw new Error(`clients: not a YYYY-MM-DD date: ${iso}`);
  }
  return date;
};

/** "Today", "Yesterday", "Tomorrow" (lower case inside a sentence) or "Wed 9 Dec" (5.4). */
export const clientsDate = (iso: string, today: string, where?: 'inSentence'): string => {
  const date = dayOf(iso);
  const near = NEAR[Math.round((date.getTime() - dayOf(today).getTime()) / DAY_MS)];
  if (near !== undefined) return where === 'inSentence' ? near.toLowerCase() : near;
  return `${WEEKDAYS[date.getUTCDay()]} ${date.getUTCDate()} ${MONTHS[date.getUTCMonth()]}`;
};

export type ClientsRowView = {
  kind: GdRowKind;
  statusText: string;
  /** Only an overdue client has one. */
  figure: string | undefined;
  /** The row's name for assistive technology. */
  label: string;
};

/** A row's status line, figure and accessible name (5.4). */
export const clientsRowView = (row: RosterRow, today: string): ClientsRowView => {
  // A role that may not read the status gets no line (6, "Not drawn").
  if (row.status === null) {
    return { kind: 'ok', statusText: '', figure: undefined, label: row.name };
  }
  const kind = clientsKind(row.status);
  if (kind === 'ok') {
    const statusText =
      row.nextDueOn === null
        ? STATUS.ok.line
        : `Next check-in ${clientsDate(row.nextDueOn, today, 'inSentence')}`;
    return {
      kind,
      statusText,
      figure: undefined,
      label: `${row.name}. On track. ${statusText}`,
    };
  }
  const days = row.status.daysOverdue;
  if (kind === 'overdue' && days !== null) {
    return {
      kind,
      statusText: STATUS.overdue.line,
      figure: `${days} d`,
      label: `${row.name}. Check-in overdue by ${days} day${days === 1 ? '' : 's'}`,
    };
  }
  const statusText = STATUS[kind].line;
  return { kind, statusText, figure: undefined, label: `${row.name}. ${statusText}` };
};

/** The order button's one word (5.3). */
export const CLIENTS_ORDER: Readonly<Record<ClientsSort, string>> = {
  status: 'Urgent',
  name: 'A to Z',
};

/** "Order: {current}. Change to {other}" (5.3). */
export const clientsSortName = (sort: ClientsSort): string =>
  `Order: ${CLIENTS_SORT[sort]}. Change to ${CLIENTS_SORT[sort === 'status' ? 'name' : 'status']}`;

/** The scrubber's word (5.10): the status in urgency order, the name's first letter in name order. */
export const clientsScrubWord = (sort: ClientsSort, kind: GdRowKind, name: string): string =>
  sort === 'status' ? STATUS[kind].scrub : name.trim().charAt(0).toLocaleUpperCase();

/** "{N} clients." or "{N} matches for {query}." (9.2). */
export const clientsCountLine = (count: number, q: string): string =>
  q === ''
    ? `${count} client${count === 1 ? '' : 's'}.`
    : `${count} match${count === 1 ? '' : 'es'} for ${q}.`;

/** "{name}. {status line}." on a selection or an arrow key (9.2). */
export const clientsSelectedLine = (row: RosterRow, today: string): string => {
  const { statusText } = clientsRowView(row, today);
  return statusText === '' ? `${row.name}.` : `${row.name}. ${statusText}.`;
};

export type ClientsNote = {
  icon: GdIconName;
  title: string;
  body: string;
  action: { label: string; does: 'new' | 'retry' | 'clear' | 'all' };
};

/** Desktop, no page open (owner, 2026-12-10): the stage's note. */
export const CLIENTS_PICK = {
  title: 'No client selected',
  line: 'Pick a client from the list to see their details.',
} as const;

/** The full-screen notes of states 6 and 7. */
export const CLIENTS_NOTE: Readonly<Record<'first' | 'error', ClientsNote>> = {
  first: {
    icon: 'users',
    title: 'No clients yet',
    body: 'Add your first client to start their plan.',
    action: { label: 'New client', does: 'new' },
  },
  error: {
    icon: 'alert',
    title: "Can't load your clients",
    body: 'Check your connection, then try again.',
    action: { label: 'Try again', does: 'retry' },
  },
};

const QUERY_CUT = 22;
const EMPTY_CHIP: Readonly<Record<Exclude<ClientsShow, 'all'>, { title: string; body: string }>> = {
  attention: { title: 'Nobody needs you', body: 'Every check-in is in hand.' },
  new: { title: 'No new clients', body: 'This list fills on its own.' },
  onTrack: { title: 'Nobody is on track yet', body: 'This list fills on its own.' },
};

/** The note under the plate when the list is empty (6, states 8 to 10). `all` is the search's count over every chip. */
export const clientsEmptyNote = (list: {
  q: string;
  show: ClientsShow;
  all: number;
}): ClientsNote => {
  const { q, show, all } = list;
  const cut = q.length > QUERY_CUT ? `${q.slice(0, QUERY_CUT)}…` : q;
  const showAll = { label: `Show all ${all}`, does: 'all' } as const;
  if (q !== '' && show !== 'all' && all > 0) {
    const label = CLIENTS_CHIPS.find((chip) => chip.key === show)?.label;
    return {
      icon: 'search',
      title: `No matches in ${label}`,
      body: `${all} other client${all === 1 ? ' matches' : 's match'} “${cut}”.`,
      action: showAll,
    };
  }
  if (q !== '') {
    return {
      icon: 'search',
      title: `No matches for “${cut}”`,
      body: 'Check the spelling, or try fewer letters.',
      action: { label: 'Clear search', does: 'clear' },
    };
  }
  if (show === 'all')
    throw new Error('clients: an empty roster is the first run note, not this one');
  return { icon: 'check', ...EMPTY_CHIP[show], action: showAll };
};
