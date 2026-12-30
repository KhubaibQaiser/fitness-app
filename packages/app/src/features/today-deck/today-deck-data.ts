import { z } from 'zod';
import { formatRestrictionLabel } from '@gymos/core/nutrition';
import { formatWeight, type WeightUnit } from '@gymos/core/units';
import { formatShortDate } from '../../lib/format/dates';
import { weightText } from '../../lib/format/units';
import { ROUTES_ON_WEB } from '../shell/route-on-web';

/**
 * Today's data at the screen's boundary (Glass Deck Today, design.md 3.6, 3.7, 8, 12.2). `GET /v1/today`
 * is checked here before anything draws it: the week ring and the weigh-in chart throw on bad values
 * (issue 328), so bad data becomes the designed error state, never a crash.
 */

export type DeckKind = 'flag' | 'blocked' | 'overdue' | 'due' | 'draft';

export type DeckFigure = { num: string; unit: string; caption: string };
export type DeckNote = { date: string; body: string };
export type DeckWeighIn = {
  date: string;
  weight: string;
  dir: 'up' | 'down' | 'flat';
  /** How far it moved against the largest move shown, 0 to 1 (the mark's bar). */
  move: number;
};

export type DeckClient = {
  id: string;
  name: string;
  kind: DeckKind;
  /** Days waiting, for the rail's "N d" and the token's name; null when the data gives no date (a blocked plan). */
  days: number | null;
  figure: DeckFigure | null;
  reason: string;
  /** The short status a peeking card shows on the right. */
  peek: string;
  /** Where the primary action goes (Today 8.5). "Start check-in" gets `from` and `next` from the queue. */
  href: string;
  startsCheckIn: boolean;
  /** Weigh-ins oldest first, at most 8: the weight in kg and the date as the chart's axis prints it (O313). */
  weights: { kg: number; date: string }[];
  unit: WeightUnit;
  lastNote: DeckNote | null;
  earlierNotes: DeckNote[];
  weighIns: DeckWeighIn[];
  /** Null: no live plan and not a draft; the plan well says "No plan yet." (O255). */
  plan: { line: string; live: boolean } | null;
};

export type DeckWeek = { done: number; total: number };
export type DeckData = { clients: DeckClient[]; week: DeckWeek | null; nextDueOn: string | null };

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}/);
const count = z.number().int().nonnegative();
const kg = z.number().positive();
const reading = z.discriminatedUnion('flag', [
  z.object({
    flag: z.enum(['BP_CRISIS', 'BP_ELEVATED_WITH_MEDICAL']),
    systolic: count,
    diastolic: count,
  }),
  z.object({ flag: z.literal('RHR_SPIKE'), bpm: count }),
  z.object({ flag: z.literal('RAPID_LOSS'), changeKg: z.number(), days: count }),
]);
const item = z.object({
  clientId: z.string().min(1),
  clientName: z.string(),
  weights: z.array(z.object({ kg, at: day, recordedOn: day.optional() })),
  notes: z.array(z.object({ id: z.string(), body: z.string(), createdAt: day })),
  livePlan: z.object({ version: count, publishedAt: day }).nullable(),
  reason: z.discriminatedUnion('kind', [
    z.object({ kind: z.literal('RED_FLAG'), since: day }),
    z.object({ kind: z.literal('PLAN_NEEDS_REVIEW'), planId: z.string(), planVersion: count }),
    z.object({
      kind: z.literal('CHECKIN_OVERDUE'),
      checkInId: z.string(),
      scheduledFor: day,
      daysOverdue: count,
    }),
    z.object({ kind: z.literal('CHECKIN_DUE'), checkInId: z.string(), scheduledFor: day }),
    z.object({
      kind: z.literal('DRAFT_AWAITING_PUBLISH'),
      planId: z.string(),
      planVersion: count,
      madeAt: day,
    }),
  ]),
  detail: z
    .discriminatedUnion('kind', [
      z.object({
        kind: z.literal('RED_FLAG'),
        checkInId: z.string(),
        scheduledFor: day,
        flags: z.array(z.string()),
        reading: reading.nullable(),
        moreFlags: count,
      }),
      z.object({
        kind: z.literal('PLAN_NEEDS_REVIEW'),
        conflicts: z.array(z.object({ foodName: z.string(), allergen: z.string() })),
        ruleConflicts: z.array(z.object({ foodName: z.string(), rule: z.string() })).default([]),
      }),
    ])
    .nullish(),
});
type Item = z.infer<typeof item>;

const todaySchema = z.object({
  groups: z.object({
    redFlags: z.array(item),
    plansBlocked: z.array(item),
    overdue: z.array(item),
    dueToday: z.array(item),
    drafts: z.array(item),
  }),
  nextDueOn: day.nullable(),
  week: z
    .object({ done: count, total: count })
    .refine((w) => w.done <= w.total || w.total === 0, 'more done than owed')
    .nullish(),
});

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "18 Aug" from the date part of YYYY-MM-DD or an ISO time (the outlet's own day, so no time zone moves it). */
export const shortDate = (iso: string): string => {
  const [, m, d] = iso.slice(0, 10).split('-').map(Number);
  const month = MONTHS[(m ?? 0) - 1];
  if (month === undefined || d === undefined || Number.isNaN(d))
    throw new Error(`shortDate: not a date "${iso}"`);
  return `${d} ${month}`;
};

const utcDay = (iso: string) => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10));

/** Whole days from `from` to `to` (both YYYY-MM-DD), never below 0. */
export const daysBetween = (from: string, to: string): number =>
  Math.max(0, Math.round((utcDay(to) - utcDay(from)) / 86_400_000));

/** The local calendar day as YYYY-MM-DD. */
export const localDay = (now: Date): string =>
  `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

/** Days in full up to 999, then "999+" (Today 4.6). */
export const daysText = (n: number): string => (n > 999 ? '999+' : String(n));

/** A change in the coach's unit: one decimal, a real minus sign, never more than five characters ("−12.5"). */
const signedWeight = (kg: number, unit: WeightUnit): string => {
  const { value } = formatWeight(kg, unit);
  const text = `${value < 0 ? '−' : value > 0 ? '+' : ''}${Math.abs(value).toFixed(1)}`;
  // A change of 100 or more, in kg or lb, drops the decimal to stay inside five characters.
  return text.length > 5 ? `${text.slice(0, 1)}${formatWeight(Math.abs(kg), unit, 0).value}` : text;
};

const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);
export const NOBODY = ' Nobody has reviewed it yet.';
const FLAG_SENTENCE: Record<string, string> = {
  RAPID_LOSS: 'Rapid weight loss at the {date} check-in',
  BP_CRISIS: 'Very high blood pressure at the {date} check-in',
  BP_ELEVATED_WITH_MEDICAL:
    'Raised blood pressure with a medical condition on file, at the {date} check-in',
  RHR_SPIKE: 'Resting heart rate jumped at the {date} check-in',
};
// Not drawn or ruled: a flag code the copy table does not know, or a red flag the role may not read (build-log).
const FLAG_FALLBACK = 'Red flag at the {date} check-in';

export const flagSentence = (code: string | undefined, date: string): string =>
  ((code === undefined ? undefined : FLAG_SENTENCE[code]) ?? FLAG_FALLBACK).replace(
    'the {date}',
    /\d/.test(date) ? `the ${date}` : `${date}'s`,
  );

const redFlag = (
  it: Item,
  since: string,
  unit: WeightUnit,
): Pick<DeckClient, 'figure' | 'reason' | 'href'> => {
  const detail = it.detail?.kind === 'RED_FLAG' ? it.detail : null;
  const r = detail?.reading ?? null;
  const code = r?.flag ?? detail?.flags[0];
  const date = shortDate(detail?.scheduledFor ?? since);
  const more = detail?.moreFlags ?? 0;
  const tail = more > 0 ? ` and ${more} more ${plural(more, 'flag', 'flags')}` : '';
  const figure: DeckFigure | null =
    r === null
      ? null
      : r.flag === 'RAPID_LOSS'
        ? {
            num: signedWeight(r.changeKg, unit),
            unit,
            caption: `in ${r.days} ${plural(r.days, 'day', 'days')}`,
          }
        : r.flag === 'RHR_SPIKE'
          ? { num: String(r.bpm), unit: 'bpm', caption: 'resting' }
          : { num: `${r.systolic}/${r.diastolic}`, unit: 'mmHg', caption: '' };
  return {
    figure,
    reason: `${flagSentence(code, date)}${tail}.${NOBODY}`,
    href:
      detail === null
        ? // Native has History, not Progress, until PR D (O407); web has only Progress (O406).
          `/clients/${it.clientId}/${ROUTES_ON_WEB ? 'progress' : 'history'}`
        : `/clients/${it.clientId}/check-ins/${detail.checkInId}`,
  };
};

type Weight = Item['weights'][number];

const dayOf = (w: Weight): string => w.recordedOn ?? w.at.slice(0, 10);

const weighIns = (weights: Weight[], unit: WeightUnit): DeckWeighIn[] => {
  // The four before the latest, newest first, each against the one before it (Today 3.7).
  const rows: { at: string; kg: number; delta: number }[] = [];
  for (let k = weights.length - 2; k >= 1 && rows.length < 4; k -= 1) {
    const now = weights[k];
    const before = weights[k - 1];
    if (now === undefined || before === undefined) break;
    rows.push({ at: dayOf(now), kg: now.kg, delta: formatWeight(now.kg - before.kg, unit).value });
  }
  const largest = Math.max(0.1, ...rows.map((r) => Math.abs(r.delta)));
  return rows.map((r) => ({
    date: shortDate(r.at),
    weight: weightText(r.kg, { weight: unit }),
    dir: r.delta > 0 ? 'up' : r.delta < 0 ? 'down' : 'flat',
    move: Math.abs(r.delta) / largest,
  }));
};

const toClient = (it: Item, today: string, unit: WeightUnit): DeckClient => {
  const hub = `/clients/${it.clientId}`;
  const latest = it.weights[it.weights.length - 1]?.kg ?? null;
  const notes = it.notes.map((n) => ({ date: shortDate(n.createdAt), body: n.body }));
  const livePlan = it.livePlan
    ? {
        line: `Plan v${it.livePlan.version}, published ${shortDate(it.livePlan.publishedAt)}`,
        live: true,
      }
    : null;
  const base = {
    id: it.clientId,
    name: it.clientName,
    // The date part only, so the chart prints the outlet's day as the rows do (`shortDate`).
    weights: it.weights
      .slice(-8)
      .map((w) => ({ kg: w.kg, date: formatShortDate(dayOf(w), today) })),
    lastNote: notes[0] ?? null,
    earlierNotes: notes.slice(1, 3),
    weighIns: weighIns(it.weights.slice(-8), unit),
    plan: livePlan,
    unit,
    startsCheckIn: false,
  };
  const r = it.reason;
  switch (r.kind) {
    case 'RED_FLAG':
      return {
        ...base,
        kind: 'flag',
        days: daysBetween(r.since, today),
        peek: 'Red flag',
        ...redFlag(it, r.since, unit),
      };
    case 'CHECKIN_OVERDUE':
      return {
        ...base,
        kind: 'overdue',
        days: r.daysOverdue,
        figure: {
          num: daysText(r.daysOverdue),
          unit: plural(r.daysOverdue, 'day', 'days'),
          caption: `since ${shortDate(r.scheduledFor)}`,
        },
        reason: `${r.daysOverdue > 30 ? 'Long overdue. ' : ''}The check-in has not been started.`,
        peek: `Overdue ${daysText(r.daysOverdue)} d`,
        href: `${hub}/check-in`,
        startsCheckIn: true,
      };
    case 'CHECKIN_DUE':
      return {
        ...base,
        kind: 'due',
        days: 0,
        figure:
          latest === null
            ? null
            : {
                num: formatWeight(latest, unit).value.toFixed(1),
                unit,
                caption: 'latest weigh-in',
              },
        reason: 'The check-in is due today.',
        peek: 'Due today',
        href: `${hub}/check-in`,
        startsCheckIn: true,
      };
    case 'DRAFT_AWAITING_PUBLISH': {
      const waited = daysBetween(r.madeAt, today);
      return {
        ...base,
        kind: 'draft',
        days: waited,
        figure: { num: daysText(waited), unit: 'days', caption: 'waiting to publish' },
        reason: `Plan v${r.planVersion} is ready. The client cannot see it until you publish.`,
        peek: `Draft v${r.planVersion}`,
        href: `${hub}/plan`,
        plan: livePlan ?? { line: 'No earlier version', live: false },
      };
    }
    case 'PLAN_NEEDS_REVIEW': {
      const conflicts =
        it.detail?.kind === 'PLAN_NEEDS_REVIEW'
          ? [
              ...it.detail.conflicts.map((c) => ({ foodName: c.foodName, with: c.allergen })),
              ...it.detail.ruleConflicts.map((c) => ({
                foodName: c.foodName,
                with: formatRestrictionLabel(c.rule),
              })),
            ]
          : [];
      const first = conflicts[0];
      const more = conflicts.length - 1;
      return {
        ...base,
        kind: 'blocked',
        days: null,
        figure:
          conflicts.length === 0
            ? null
            : {
                num: String(conflicts.length),
                unit: plural(conflicts.length, 'clash', 'clashes'),
                caption: 'with their restrictions',
              },
        reason:
          first === undefined
            ? `Plan v${r.planVersion} clashes with their restrictions.`
            : `Plan v${r.planVersion} includes ${first.foodName}, which clashes with ${first.with}${more > 0 ? ` and ${more} more` : ''}.`,
        peek: `Blocked v${r.planVersion}`,
        href: `${hub}/plan`,
      };
    }
  }
};

export type DeckParse = { ok: true; data: DeckData } | { ok: false; error: z.ZodError };

/**
 * Checks `GET /v1/today` and maps it to the deck, in the ruled order (O200): red flags, blocked plans,
 * overdue (longest first, as the API sorts), due today, drafts. A client is in the deck once, at its
 * most urgent place. `now` is the local clock, for the days a draft has waited.
 */
export const parseTodayDeck = (raw: unknown, now: Date, unit: WeightUnit): DeckParse => {
  const parsed = todaySchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: parsed.error };
  const g = parsed.data.groups;
  const today = localDay(now);
  const seen = new Set<string>();
  const clients: DeckClient[] = [];
  for (const it of [...g.redFlags, ...g.plansBlocked, ...g.overdue, ...g.dueToday, ...g.drafts]) {
    if (seen.has(it.clientId)) continue;
    seen.add(it.clientId);
    clients.push(toClient(it, today, unit));
  }
  const w = parsed.data.week;
  return {
    ok: true,
    data: {
      clients,
      week:
        w === null || w === undefined || w.total === 0 ? null : { done: w.done, total: w.total },
      nextDueOn: parsed.data.nextDueOn,
    },
  };
};
