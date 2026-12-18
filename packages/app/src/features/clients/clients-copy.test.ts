import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import type { RosterRow } from '@gymos/contracts';
import {
  CLIENTS_ADHERENCE,
  CLIENTS_CHIPS,
  CLIENTS_GOAL,
  CLIENTS_NOTE,
  CLIENTS_ORDER,
  CLIENTS_SORT,
  CLIENTS_WORDS,
  clientsCountLine,
  clientsDate,
  clientsEmptyNote,
  clientsKind,
  clientsRowView,
  clientsScrubWord,
  clientsSelectedLine,
  clientsSortName,
} from './clients-copy';

const DOC = readFileSync(
  fileURLToPath(new URL('../../../../../docs/revamp/design/clients/design.md', import.meta.url)),
  'utf8',
);

const TODAY = '2026-12-09';

const row = (over: Partial<RosterRow> = {}): RosterRow => ({
  id: 'c1',
  name: 'Demo client 1',
  goalPreset: 'LOSE',
  status: { code: null, needsAttention: false, daysOverdue: null },
  lastCheckInOn: '2026-12-02',
  lastAdherence: 4,
  nextDueOn: '2026-12-16',
  weightKg: 80,
  weightChangeKg: -1,
  plan: { status: 'PUBLISHED', version: 2 },
  ...over,
});

const status = (code: string | null, daysOverdue: number | null = null) => ({
  code,
  needsAttention: code === 'RED_FLAG' || code === 'CHECKIN_OVERDUE' || code === 'OFF_TRACK',
  daysOverdue,
});

describe('clientsDate (design 5.4)', () => {
  it('names the days next to today, and writes any other as weekday, day and month', () => {
    expect(clientsDate('2026-12-09', TODAY)).toBe('Today');
    expect(clientsDate('2026-12-08', TODAY)).toBe('Yesterday');
    expect(clientsDate('2026-12-10', TODAY)).toBe('Tomorrow');
    expect(clientsDate('2026-12-16', TODAY)).toBe('Wed 16 Dec');
    expect(clientsDate('2026-08-22', TODAY)).toBe('Sat 22 Aug');
  });

  it('lower-cases the named days inside a sentence only', () => {
    expect(clientsDate('2026-12-10', TODAY, 'inSentence')).toBe('tomorrow');
    expect(clientsDate('2026-12-16', TODAY, 'inSentence')).toBe('Wed 16 Dec');
  });

  it('throws for a date that is not YYYY-MM-DD', () => {
    expect(() => clientsDate('16 Dec', TODAY)).toThrow(/16 Dec/);
  });
});

describe('clientsRowView (design 5.4)', () => {
  it.each([
    ['RED_FLAG', null, 'flag', 'Red flag', undefined, 'Demo client 1. Red flag'],
    [
      'CHECKIN_OVERDUE',
      19,
      'overdue',
      'Check-in overdue',
      '19 d',
      'Demo client 1. Check-in overdue by 19 days',
    ],
    [
      'CHECKIN_OVERDUE',
      1,
      'overdue',
      'Check-in overdue',
      '1 d',
      'Demo client 1. Check-in overdue by 1 day',
    ],
    ['OFF_TRACK', null, 'off', 'Off track', undefined, 'Demo client 1. Off track'],
    [
      'CHECKIN_DUE',
      null,
      'due',
      'Check-in due today',
      undefined,
      'Demo client 1. Check-in due today',
    ],
    ['NEW_CLIENT', null, 'new', 'New client', undefined, 'Demo client 1. New client'],
    [
      null,
      null,
      'ok',
      'Next check-in Wed 16 Dec',
      undefined,
      'Demo client 1. On track. Next check-in Wed 16 Dec',
    ],
  ] as const)('%s: kind, status line, figure and name', (code, days, kind, line, figure, label) => {
    expect(clientsRowView(row({ status: status(code, days) }), TODAY)).toEqual({
      kind,
      statusText: line,
      figure,
      label,
    });
  });

  it('a red flag that is also overdue shows no figure', () => {
    expect(clientsRowView(row({ status: status('RED_FLAG', 3) }), TODAY).figure).toBeUndefined();
  });

  it('on track reads the next check-in in sentence case, or "On track" with no date', () => {
    const tomorrow = clientsRowView(row({ nextDueOn: '2026-12-10' }), TODAY);
    expect(tomorrow.statusText).toBe('Next check-in tomorrow');
    const none = clientsRowView(row({ nextDueOn: null }), TODAY);
    expect(none.statusText).toBe('On track');
    expect(none.label).toBe('Demo client 1. On track. On track');
  });

  it('a status the role may not read leaves the line out (design 6, not drawn)', () => {
    expect(clientsRowView(row({ status: null }), TODAY)).toEqual({
      kind: 'ok',
      statusText: '',
      figure: undefined,
      label: 'Demo client 1',
    });
  });

  it('throws for a reason code the design does not word', () => {
    expect(() => clientsKind(status('PLAN_EXPIRED'))).toThrow(/PLAN_EXPIRED/);
  });
});

describe('chips, order and the scrubber (design 5.2, 5.3, 5.10)', () => {
  it('has the four chips in order, each with its server chip', () => {
    expect(CLIENTS_CHIPS).toEqual([
      { key: 'all', label: 'All', count: 'all' },
      { key: 'attention', label: 'Needs you', count: 'attention' },
      { key: 'new', label: 'New', count: 'new' },
      { key: 'onTrack', label: 'On track', count: 'onTrack' },
    ]);
  });

  it('names the order button by the current order and the other', () => {
    expect(CLIENTS_SORT).toEqual({ status: 'Most urgent first', name: 'Name, A to Z' });
    expect(CLIENTS_ORDER).toEqual({ status: 'Urgent', name: 'A to Z' });
    expect(clientsSortName('status')).toBe('Order: Most urgent first. Change to Name, A to Z');
    expect(clientsSortName('name')).toBe('Order: Name, A to Z. Change to Most urgent first');
  });

  it("the scrubber says the status in urgency order and the name's first letter in name order", () => {
    const words = (['flag', 'overdue', 'off', 'due', 'new', 'ok'] as const).map((kind) =>
      clientsScrubWord('status', kind, 'demo client'),
    );
    expect(words).toEqual(['Red flag', 'Overdue', 'Off track', 'Due', 'New', 'On track']);
    expect(clientsScrubWord('name', 'ok', 'demo client')).toBe('D');
    expect(clientsScrubWord('name', 'ok', '  élan')).toBe('É');
  });
});

describe('announcements (design 9.2)', () => {
  it('counts clients, or matches for a search, in the singular and the plural', () => {
    expect(clientsCountLine(12, '')).toBe('12 clients.');
    expect(clientsCountLine(1, '')).toBe('1 client.');
    expect(clientsCountLine(3, 'demo')).toBe('3 matches for demo.');
    expect(clientsCountLine(1, 'demo')).toBe('1 match for demo.');
  });

  it('says the selected client with its status line', () => {
    expect(clientsSelectedLine(row({ status: status('RED_FLAG') }), TODAY)).toBe(
      'Demo client 1. Red flag.',
    );
  });
});

describe('clientsEmptyNote (design 6, states 8 to 10)', () => {
  it('no matches for a search: the query, cut at 22 characters, and Clear search', () => {
    expect(clientsEmptyNote({ q: 'zzz', show: 'all', all: 0 })).toEqual({
      icon: 'search',
      title: 'No matches for “zzz”',
      body: 'Check the spelling, or try fewer letters.',
      action: { label: 'Clear search', does: 'clear' },
    });
    expect(clientsEmptyNote({ q: 'a'.repeat(30), show: 'all', all: 0 }).title).toBe(
      `No matches for “${'a'.repeat(22)}…”`,
    );
  });

  it('no matches inside a chip while other clients match: Show all N', () => {
    expect(clientsEmptyNote({ q: 'demo', show: 'new', all: 3 })).toEqual({
      icon: 'search',
      title: 'No matches in New',
      body: '3 other clients match “demo”.',
      action: { label: 'Show all 3', does: 'all' },
    });
    expect(clientsEmptyNote({ q: 'demo', show: 'attention', all: 1 }).body).toBe(
      '1 other client matches “demo”.',
    );
  });

  it('a search that matches nobody inside a chip reads as no matches for the search', () => {
    expect(clientsEmptyNote({ q: 'zzz', show: 'new', all: 0 }).title).toBe('No matches for “zzz”');
  });

  it.each([
    ['attention', 'Nobody needs you', 'Every check-in is in hand.'],
    ['new', 'No new clients', 'This list fills on its own.'],
    ['onTrack', 'Nobody is on track yet', 'This list fills on its own.'],
  ] as const)('an empty %s chip with no search', (show, title, body) => {
    expect(clientsEmptyNote({ q: '', show, all: 12 })).toEqual({
      icon: 'check',
      title,
      body,
      action: { label: 'Show all 12', does: 'all' },
    });
  });

  it('throws for an empty All chip with no search: that is the first-run note', () => {
    expect(() => clientsEmptyNote({ q: '', show: 'all', all: 0 })).toThrow(/first run/);
  });
});

describe('every fixed word is the design doc’s', () => {
  const fixed = [
    ...CLIENTS_CHIPS.map((chip) => chip.label),
    ...Object.values(CLIENTS_SORT),
    ...Object.values(CLIENTS_GOAL),
    ...CLIENTS_ADHERENCE.slice(1),
    ...Object.values(CLIENTS_NOTE).flatMap((note) => [note.title, note.body, note.action.label]),
    ...Object.values(CLIENTS_WORDS),
  ];

  it.each(fixed)('"%s" is in clients/design.md', (words) => {
    expect(DOC).toContain(words);
  });

  it('has the first-run and error notes of states 6 and 7', () => {
    expect(CLIENTS_NOTE).toEqual({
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
    });
  });

  it('words adherence 1 to 5 and the four goals', () => {
    expect(CLIENTS_ADHERENCE).toEqual([
      '',
      'Off plan',
      'Mostly off plan',
      'Partly on plan',
      'Mostly on plan',
      'Fully on plan',
    ]);
    expect(CLIENTS_GOAL).toEqual({
      LOSE: 'Lose weight',
      GAIN: 'Gain weight',
      MAINTAIN: 'Maintain',
      RECOMP: 'Recomposition',
    });
  });
});

describe('a failed next page (design.md 6, "Not drawn", O200)', () => {
  it('reads "Couldn\'t load more." with a "Try again" text button', () => {
    expect(CLIENTS_WORDS.moreFailed).toBe("Couldn't load more.");
    expect(CLIENTS_WORDS.retry).toBe('Try again');
  });
});
