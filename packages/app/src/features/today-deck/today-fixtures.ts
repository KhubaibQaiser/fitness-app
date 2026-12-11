import { localDay } from './today-deck-data';
import type { DeckFilter } from './today-deck-queue';

/**
 * Dev-only Today data (PR 8 pass 5): the prototype's own clients (`docs/revamp/screens/today.html`, scope
 * "mine") as raw `GET /v1/today` answers, so the real parser, deck and motion run on them, plus every state
 * of Today design.md section 4. Every name is invented ("Demo client N"). Dates count back from `now`, so the
 * day counts match the prototype while the dates are the real calendar's.
 */

export type TodayFixtureStep = { afterMs: number; raw: unknown };
export type TodayFixture =
  /** `instant`: the route's waiting shape (`loading.tsx`), skeleton from the first frame and no time-out. */
  | { kind: 'loading'; instant?: true }
  | { kind: 'error'; network: boolean }
  | {
      kind: 'data';
      /** The first answer, then later answers (a client leaving gives the done moment). */
      steps: readonly TodayFixtureStep[];
      /** A refresh failed with data on screen (4.7). */
      offline: boolean;
      /** The filter the deck opens on. */
      filter: DeckFilter;
    };

export const TODAY_FIXTURE_NAMES = [
  'loading',
  'populated',
  'empty-filter',
  'no-week',
  'cleared',
  'error',
  'error-network',
  'offline',
  'bad-data',
  'done',
  'clearing',
  'long-names',
  'many',
  'sparse',
] as const;
export type TodayFixtureName = (typeof TODAY_FIXTURE_NAMES)[number];

type Kind = 'flag' | 'overdue' | 'draft';
/** `sparse`: one weigh-in, no notes and no live plan (a new client). */
type Row = { n: number; kind: Kind; days: number; name?: string; sparse?: boolean };

// today.html NOTES, RAW (the "mine" rows, in its order) and WEEK.mine.
const NOTES = [
  'Travelling for work, will weigh in on Sunday.',
  'Knee felt fine on the long run. Wants to add a fourth day.',
  'Sleep has been poor this fortnight, energy low in the evening.',
  'Asked to swap the Thursday session for a home workout.',
  'Hit every session last week. Appetite is up.',
  'Missed two sessions, back from a cold.',
] as const;
const PROTOTYPE: readonly Row[] = [
  { n: 1, kind: 'flag', days: 19 },
  { n: 4, kind: 'overdue', days: 109 },
  { n: 5, kind: 'overdue', days: 47 },
  { n: 2, kind: 'draft', days: 3 },
  { n: 6, kind: 'overdue', days: 33 },
  { n: 8, kind: 'overdue', days: 14 },
  { n: 10, kind: 'overdue', days: 6 },
  { n: 12, kind: 'overdue', days: 2 },
];
const WEEK = { done: 3, total: 9 } as const;

const note = (n: number) => NOTES[n % NOTES.length] as string;

/** today.html `build()`: eight weigh-ins per client, the flagged one with its 3.1 kg drop. */
const weights = (n: number, kind: Kind): number[] =>
  kind === 'flag'
    ? [84.2, 84, 83.9, 83.6, 83.8, 83.4, 83.1, 80]
    : Array.from(
        { length: 8 },
        (_, i) =>
          +(62 + n * 2.3 + Math.sin(n * 1.7 + i * 0.9) * 0.6 - i * 0.12 * ((n % 3) - 1)).toFixed(1),
      );

const item = (now: Date, { n, kind, days, name, sparse }: Row) => {
  const ago = (d: number) => {
    const at = new Date(now);
    at.setDate(at.getDate() - d);
    return localDay(at);
  };
  const ver = n === 2 ? 2 : 1;
  const livePlan = sparse
    ? null
    : kind === 'draft'
      ? ver > 1
        ? { version: ver - 1, publishedAt: ago(days + 42) }
        : null
      : { version: 1 + (n % 3), publishedAt: ago(days + 30) };
  const reason =
    kind === 'flag'
      ? { kind: 'RED_FLAG', since: ago(days) }
      : kind === 'overdue'
        ? {
            kind: 'CHECKIN_OVERDUE',
            checkInId: `ci-${n}`,
            scheduledFor: ago(days),
            daysOverdue: days,
          }
        : {
            kind: 'DRAFT_AWAITING_PUBLISH',
            planId: `plan-${n}`,
            planVersion: ver,
            madeAt: ago(days),
          };
  return {
    clientId: `demo-${n}`,
    clientName: name ?? `Demo client ${n}`,
    weights: weights(n, kind)
      .map((kg, i) => ({ kg, at: ago(days + (7 - i) * 7) }))
      .slice(sparse ? -1 : 0),
    notes: sparse
      ? []
      : [
          { id: `note-${n}-1`, body: note(n), createdAt: ago(days + (kind === 'draft' ? 4 : 7)) },
          { id: `note-${n}-2`, body: note(n + 2), createdAt: ago(days + 14) },
          { id: `note-${n}-3`, body: note(n + 4), createdAt: ago(days + 21) },
        ],
    livePlan,
    reason,
    detail:
      kind === 'flag'
        ? {
            kind: 'RED_FLAG',
            checkInId: `ci-${n}`,
            scheduledFor: ago(days),
            flags: ['RAPID_LOSS'],
            reading: { flag: 'RAPID_LOSS', changeKg: -3.1, days: 7 },
            moreFlags: 0,
          }
        : null,
  };
};

const answer = (now: Date, rows: readonly Row[], week: { done: number; total: number } | null) => {
  const of = (k: Kind) => rows.filter((r) => r.kind === k).map((r) => item(now, r));
  return {
    groups: {
      redFlags: of('flag'),
      plansBlocked: [],
      overdue: of('overdue'),
      dueToday: [],
      drafts: of('draft'),
    },
    nextDueOn: null,
    week,
  };
};

const data = (
  steps: readonly TodayFixtureStep[],
  more: { offline?: boolean; filter?: DeckFilter } = {},
): TodayFixture => ({
  kind: 'data',
  steps,
  offline: more.offline ?? false,
  filter: more.filter ?? 'all',
});

/** 500 clients for the long queue (O227): a red flag every 50, a draft every 7, the rest overdue. */
const many = (): Row[] =>
  Array.from({ length: 500 }, (_, i) => {
    const n = i + 1;
    const kind: Kind = n % 50 === 1 ? 'flag' : n % 7 === 0 ? 'draft' : 'overdue';
    return { n, kind, days: kind === 'draft' ? 1 + (n % 9) : 1 + ((n * 7) % 120) };
  });

const LONG = 'Demo client with a family name long enough to need two lines';
// Long enough to dismiss Expo Go's status-bar red box (issue 332) before the client leaves on iOS.
const DONE_AFTER_MS = 8000;

const build = (name: TodayFixtureName, now: Date): TodayFixture => {
  const at0 = (rows: readonly Row[], week: { done: number; total: number } | null) => [
    { afterMs: 0, raw: answer(now, rows, week) },
  ];
  const rest = PROTOTYPE.filter((r) => r.n !== 1);
  switch (name) {
    case 'loading':
      return { kind: 'loading' };
    case 'populated':
      return data(at0(PROTOTYPE, WEEK));
    case 'empty-filter':
      return data(at0(rest, { done: 4, total: 9 }), { filter: 'flag' });
    case 'no-week':
      return data(at0(PROTOTYPE, null));
    case 'cleared':
      return data(at0([], { done: 9, total: 9 }));
    case 'error':
      return { kind: 'error', network: false };
    case 'error-network':
      return { kind: 'error', network: true };
    case 'offline':
      return data(at0(PROTOTYPE, WEEK), { offline: true });
    case 'bad-data':
      return data(at0(PROTOTYPE, { done: 10, total: 9 }));
    case 'done':
      return data([
        ...at0(PROTOTYPE, WEEK),
        { afterMs: DONE_AFTER_MS, raw: answer(now, rest, { done: 4, total: 9 }) },
      ]);
    case 'clearing':
      return data([
        ...at0([{ n: 12, kind: 'overdue', days: 2 }], { done: 8, total: 9 }),
        { afterMs: DONE_AFTER_MS, raw: answer(now, [], { done: 9, total: 9 }) },
      ]);
    case 'long-names':
      return data(
        at0(
          [
            { n: 1, kind: 'flag', days: 19, name: `${LONG} 1` },
            { n: 4, kind: 'overdue', days: 1200, name: `${LONG} 4` },
            { n: 2, kind: 'draft', days: 3, name: `${LONG} 2` },
            ...PROTOTYPE.slice(4),
          ],
          { done: 1250, total: 2360 },
        ),
      );
    case 'many':
      return data(at0(many(), { done: 128, total: 245 }));
    case 'sparse':
      return data(at0([{ n: 3, kind: 'overdue', days: 120, sparse: true }, ...rest], WEEK));
    default: {
      const never: never = name;
      throw new Error(`Today fixture: unhandled name ${String(never)}`);
    }
  }
};

const isName = (name: string): name is TodayFixtureName =>
  (TODAY_FIXTURE_NAMES as readonly string[]).includes(name);

/**
 * The fixture for `name`. Fails closed: anything but a development or test build (`env` is
 * `process.env.NODE_ENV`, inlined by Next and Metro) throws, as does a name that is not a fixture.
 */
export const todayFixture = (name: string, env: string | undefined, now: Date): TodayFixture => {
  if (env !== 'development' && env !== 'test') throw new Error('Today fixtures are dev-only');
  if (!isName(name))
    throw new Error(`Unknown Today fixture "${name}"; one of: ${TODAY_FIXTURE_NAMES.join(', ')}`);
  return build(name, now);
};
