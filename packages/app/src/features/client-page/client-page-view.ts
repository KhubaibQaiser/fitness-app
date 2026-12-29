import {
  ApiError,
  type ClientDetail,
  type ProgressCheckIn,
  type ProgressSeries,
} from '@gymos/contracts';
import { formatRestrictionLabel } from '@gymos/core/nutrition';
import { formatWeight, type UnitPrefs } from '@gymos/core/units';
import type { GdIconName, GdWeighIn } from '@gymos/ui';
import { weightText } from '../../lib/format/units';
import { clientsWeights } from '../clients/clients-card-data';
import { clientsDate } from '../clients/clients-copy';
import { flagSentence, NOBODY } from '../today-deck/today-deck-data';

/** A sentence in parts, the key phrase and figures bold (design 5.4, 5.5). */
export type Sentence = readonly { text: string; bold?: true }[];
export const sentenceText = (s: Sentence): string => s.map((p) => p.text).join('');

export type Family = 'flag' | 'overdue' | 'draft' | 'clear';
export type StateColor = 'flag' | 'over' | 'draft' | 'ink2';

/** What the strip says (5.1): the first step's icon and words, else "Off track" or "On track". */
export type PageState = {
  icon: GdIconName;
  label: string;
  short: string;
  family: Family;
  color: StateColor;
};

export type Step = PageState & {
  id: 'flag' | 'checkin' | 'review' | 'sign' | 'goal' | 'plan' | 'draft' | 'dob';
  sentence: Sentence;
  action: string;
  /** The existing screen the action opens; null where no screen exists yet (signature, date of birth). */
  href: string | null;
};

const COLOR: Record<Family, StateColor> = {
  flag: 'flag',
  overdue: 'over',
  draft: 'draft',
  clear: 'ink2',
};
const ON_TRACK: PageState = {
  icon: 'check',
  label: 'On track',
  short: 'On track',
  family: 'clear',
  color: 'ink2',
};
const OFF_TRACK: PageState = {
  icon: 'se',
  label: 'Off track',
  short: 'Off track',
  family: 'overdue',
  color: 'over',
};

const DAY_MS = 86_400_000;
export const dayNo = (iso: string): number => Date.parse(`${iso.slice(0, 10)}T00:00:00Z`) / DAY_MS;
export const isoOf = (n: number): string => new Date(n * DAY_MS).toISOString().slice(0, 10);
/** "Sat 21 Nov", "Today"; the year added when it is not this year (5.4). */
export const dateWords = (iso: string, today: string, inSentence = false): string => {
  const words = clientsDate(iso, today, inSentence ? 'inSentence' : undefined);
  const year = iso.slice(0, 4);
  return /\d/.test(words) && year !== today.slice(0, 4) ? `${words} ${year}` : words;
};
const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;

/** The current plan (shipped `index.tsx:104-107`): the first NEEDS_REVIEW, else DRAFT, else PUBLISHED. */
export const currentPlanOf = (plans: ClientDetail['plans']) =>
  plans.find((p) => p.status === 'NEEDS_REVIEW') ??
  plans.find((p) => p.status === 'DRAFT') ??
  plans.find((p) => p.status === 'PUBLISHED');

/** A signed intake has both the date and the signature (shipped `index.tsx:24-28`). */
export const isSigned = (intake: ClientDetail['client']['intake']): boolean =>
  typeof intake?.signedAt === 'string' &&
  intake.signedAt.length > 0 &&
  typeof intake.signaturePngBase64 === 'string' &&
  intake.signaturePngBase64.length > 0;

const step = (
  id: Step['id'],
  family: Family,
  icon: GdIconName,
  label: string,
  short: string,
  sentence: Sentence,
  action: string,
  href: string | null,
): Step => ({ id, family, icon, label, short, sentence, action, href, color: COLOR[family] });

const redFlag = (flagged: ProgressCheckIn, today: string, base: string, units: UnitPrefs): Step => {
  const code = flagged.verdictReasons?.find((r) => r.code === 'RED_FLAG')?.flag;
  const date = dateWords(flagged.date, today, true);
  // The prototype's words for weight loss (5.4); any other flag takes Today's words (O200, Today doc 12.2).
  const sentence: Sentence =
    (code === undefined || code === 'RAPID_LOSS') &&
    flagged.changeKg !== null &&
    flagged.changeKg < 0
      ? [
          { text: `${flagSentence('RAPID_LOSS', date)}: ` },
          { text: `${weightText(Math.abs(flagged.changeKg), units)} in 7 days`, bold: true },
          { text: `.${NOBODY}` },
        ]
      : [
          {
            text: `${flagSentence(code, date)}.${NOBODY}`,
          },
        ];
  return step(
    'flag',
    'flag',
    'flag',
    'Red flag',
    'Red flag',
    sentence,
    'Review check-in',
    `${base}/check-ins/${flagged.id}`,
  );
};

/** The steps, in the fixed order of design 5.4 (no Skip, O207 item 6). */
const stepsOf = (
  d: ClientDetail,
  checkIns: ProgressCheckIn[],
  today: string,
  units: UnitPrefs,
): Step[] => {
  const base = `/clients/${d.client.id}`;
  const out: Step[] = [];
  // The last eight check-ins are "recent", as the detail's `recentCheckIns`; the red flag stays until reviewed (O207 item 4).
  const flagged = checkIns
    .slice(-8)
    .reverse()
    .find((c) => c.verdict === 'REFER_REVIEW');
  if (flagged !== undefined) out.push(redFlag(flagged, today, base, units));
  const due = checkIns.find((c) => c.status === 'DUE');
  const late = due === undefined ? 0 : dayNo(today) - dayNo(due.date);
  if (due !== undefined && late > 0)
    out.push(
      step(
        'checkin',
        'overdue',
        'clock',
        'Check-in overdue',
        `Overdue ${late} d`,
        [
          { text: `The check-in was due ${dateWords(due.date, today, true)}. That is ` },
          { text: plural(late, 'day'), bold: true },
          { text: ' ago.' },
        ],
        'Start check-in',
        `${base}/check-in`,
      ),
    );
  else if (due !== undefined && late === 0)
    out.push(
      step(
        'checkin',
        'draft',
        'clock',
        'Check-in due',
        'Due today',
        [{ text: 'A check-in is due today.' }],
        'Start check-in',
        `${base}/check-in`,
      ),
    );
  const plan = currentPlanOf(d.plans);
  if (plan?.status === 'NEEDS_REVIEW')
    out.push(
      step(
        'review',
        'overdue',
        'alert',
        'Plan needs review',
        'Plan blocked',
        [
          {
            text: `The dietary profile changed, so plan version ${plan.version} is blocked until you review it.`,
          },
        ],
        'Review plan',
        `${base}/plan`,
      ),
    );
  if (!isSigned(d.client.intake))
    out.push(
      step(
        'sign',
        'draft',
        'edit',
        'Intake not signed',
        'Not signed',
        [{ text: 'The intake is not signed. Plans, check-ins and the intake PDF wait on it.' }],
        'Collect signature',
        null,
      ),
    );
  if (d.goal === null)
    out.push(
      step(
        'goal',
        'draft',
        'target',
        'No goal',
        'No goal',
        [{ text: 'No goal yet. Targets and plans are worked out from it.' }],
        'Set goal',
        `${base}/goal/new`,
      ),
    );
  if (d.goal !== null && plan === undefined)
    out.push(
      step(
        'plan',
        'draft',
        'doc',
        'No plan',
        'No plan',
        [
          {
            text: 'No meal plan yet. A draft is built from the goal and the dietary profile, with options for each meal.',
          },
        ],
        'Generate draft plan',
        `${base}/plan`,
      ),
    );
  if (plan?.status === 'DRAFT')
    out.push(
      step(
        'draft',
        'draft',
        'doc',
        'Draft plan',
        `Draft v${plan.version}`,
        [
          {
            text: `Plan version ${plan.version} is ready. The client cannot see it until you publish.`,
          },
        ],
        'Review draft',
        `${base}/plan`,
      ),
    );
  if (d.goal !== null && d.client.dob === null)
    out.push(
      step(
        'dob',
        'draft',
        'user',
        'Date of birth missing',
        'No birth date',
        [{ text: 'Targets assume age 30 until a date of birth is added.' }],
        'Add date of birth',
        null,
      ),
    );
  return out;
};

/** A change in the coach's unit: "−0.5 kg", "+0.2 kg", "no change" when the figure shown is 0.0 (5.10). */
export const changeText = (kg: number, units: UnitPrefs): string => {
  const { value } = formatWeight(kg, units.weight);
  return value === 0 ? 'no change' : `${value < 0 ? '−' : '+'}${weightText(Math.abs(kg), units)}`;
};

export const sinceGoalWords = (changeKg: number, units: UnitPrefs): string =>
  `${changeText(changeKg, units)} since the goal began`;

/** The metric and its caption (5.5); null without a weigh-in. */
const metricOf = (
  d: ClientDetail,
  weighed: { date: string }[],
  today: string,
  units: UnitPrefs,
) => {
  const last = weighed.at(-1);
  if (d.latestWeightKg === null || last === undefined) return null;
  const latest = formatWeight(d.latestWeightKg, units.weight);
  const shown = { num: latest.value.toFixed(1), unit: latest.unit };
  if (weighed.length === 1)
    return { ...shown, caption: `first weigh-in, ${dateWords(last.date, today, true)}` };
  if (d.goal === null)
    return { ...shown, caption: `latest weigh-in, ${dateWords(last.date, today, true)}` };
  return { ...shown, caption: sinceGoalWords(d.latestWeightKg - d.goal.startWeightKg, units) };
};

/** Overview's pace sentence (5.5): none before a weigh-in. */
const paceOf = (
  d: ClientDetail,
  weighIns: number,
  today: string,
  units: UnitPrefs,
): Sentence | null =>
  d.goal === null || d.latestWeightKg === null || weighIns === 0
    ? null
    : paceSentence(d.goal, d.latestWeightKg, weighIns, today, units);

/**
 * The pace sentence (5.5), with client-journey.ts's rules: the planned weight held at the target, 0.25 kg. The
 * arithmetic is on kg; each weight is rounded once, in the coach's unit (O696). Null without a target.
 */
export const paceSentence = (
  g: NonNullable<ClientDetail['goal']>,
  w: number,
  weighIns: number,
  today: string,
  units: UnitPrefs,
): Sentence | null => {
  const target = g.targetWeightKg;
  if (target === null) return null;
  const kg = (n: number) => {
    const { value, unit } = formatWeight(n, units.weight);
    return `${Math.abs(value).toFixed(1)} ${unit}`;
  };
  const rem = Math.round((target - w) * 10) / 10;
  const a = kg(target - w);
  const weekly = g.expectedWeeklyDeltaKg;
  if (weekly === 0)
    return rem === 0
      ? [{ text: 'Right on the ' }, { text: kg(target), bold: true }, { text: ' goal.' }]
      : [
          { text: 'Holding ' },
          { text: a, bold: true },
          { text: ` ${rem < 0 ? 'over' : 'under'} the ${kg(target)} goal.` },
        ];
  if (rem === 0 || Math.sign(rem) !== Math.sign(weekly))
    return [{ text: 'The ' }, { text: kg(target), bold: true }, { text: ' goal is reached.' }];
  if (weighIns < 2) return [{ text: a, bold: true }, { text: ` to the goal of ${kg(target)}.` }];
  const weeks = Math.max(0, (dayNo(today) - dayNo(g.startDate)) / 7);
  const raw = g.startWeightKg + weekly * weeks;
  const planned = weekly < 0 ? Math.max(target, raw) : Math.min(target, raw);
  const ahead = (w - planned) * Math.sign(weekly);
  const diff = Math.round(ahead * 10) / 10;
  const head = [{ text: a, bold: true as const }, { text: ' to go. ' }];
  if (Math.abs(diff) <= 0.25) {
    const on = isoOf(dayNo(today) + Math.round(Math.abs(rem / weekly) * 7));
    return [
      ...head,
      { text: 'On pace for ' },
      { text: dateWords(on, today), bold: true },
      { text: '.' },
    ];
  }
  return [
    ...head,
    { text: kg(ahead), bold: true },
    { text: ` ${diff > 0 ? 'ahead of' : 'behind'} the planned pace.` },
  ];
};

const safetyOf = (d: ClientDetail): string | null => {
  const severe = (d.dietaryProfile?.restrictions ?? [])
    .filter((r) => r.type === 'ALLERGY_SEVERE')
    .map((r) => formatRestrictionLabel(r.code));
  const m = d.client.medicalFlags;
  const parts = [
    severe.length > 0 ? `Severe allergy: ${severe.join(', ')}` : null,
    m?.pregnant === true ? 'Pregnant' : null,
    m?.physicianClearanceRequired === true ? 'Physician clearance required' : null,
    ...(m?.conditions ?? []),
  ].filter((p): p is string => p !== null && p !== '');
  return parts.length === 0 ? null : `${parts.join('. ')}.`;
};

/**
 * Everything Overview and the strip say about one client (design 5.1 to 5.6), from the detail and the progress
 * series (check-ins, weigh-ins and the outlet's today on one axis). No number is worked out here beyond the
 * journey's weight arithmetic the shipped page already does.
 */
export const clientPageView = (d: ClientDetail, s: ProgressSeries, units: UnitPrefs) => {
  const today = s.today;
  const checkIns = s.events.filter((e): e is ProgressCheckIn => e.kind === 'CHECK_IN');
  const weighed = s.events.filter((e) => e.kind !== 'PLAN_PUBLISHED' && e.weightKg !== null);
  const steps = stepsOf(d, checkIns, today, units);
  const next = checkIns.find((c) => c.status === 'DUE' && dayNo(c.date) > dayNo(today));
  const weighIns: GdWeighIn[] = clientsWeights(s);
  const offTrack = steps.length === 0 && d.status?.code === 'OFF_TRACK';
  return {
    steps,
    state: steps[0] ?? (offTrack ? OFF_TRACK : ON_TRACK),
    offTrack,
    calmNext: next === undefined ? null : `Next check-in ${dateWords(next.date, today, true)}`,
    safety: safetyOf(d),
    metric: metricOf(d, weighed, today, units),
    pace: paceOf(d, weighed.length, today, units),
    weighIns,
  };
};

export type ClientPageView = ReturnType<typeof clientPageView>;

export type MenuItem = {
  id: 'checkin' | 'vitals' | 'goal' | 'dietary' | 'plan' | 'note' | 'whatsapp' | 'pdf';
  label: string;
  icon: GdIconName;
  small?: string;
  /** In-app screen, or the WhatsApp address (opens outside GymOS). The PDF row runs a download, "Add note" opens its sheet. */
  href?: string;
  disabled?: true;
  busy?: true;
};

/**
 * The routes the page's controls and its menu go to, prefetched when the page draws so the move is ready at the
 * press (finding 7, O400). Goal, dietary and vitals are panel routes; `/plan` is a viewport route, kept here for
 * the prefetch only (a move into it runs no route transition).
 */
export const clientPagePanelHrefs = (clientId: string): readonly string[] => [
  `/clients/${clientId}/goal/new`,
  `/clients/${clientId}/plan`,
  `/clients/${clientId}/dietary`,
  `/clients/${clientId}/vitals/new`,
];

export const pdfFailure = (error: unknown): string =>
  error instanceof ApiError && error.code === 'SIGNATURE_UNREADABLE'
    ? "Couldn't prepare the PDF. The saved signature can't be read."
    : "Couldn't prepare the PDF. Try again.";

/**
 * The More menu's rows (5.11), in order; the WhatsApp row only with a phone number.
 */
export const clientPageMenu = (
  d: ClientDetail,
  pdf: { pending: boolean; failed: string | null },
): MenuItem[] => {
  const base = `/clients/${d.client.id}`;
  const digits = d.client.phone === null ? '' : d.client.phone.replace(/[^\d]/g, '');
  const signed = isSigned(d.client.intake);
  const items: MenuItem[] = [
    { id: 'checkin', label: 'Log check-in', icon: 'check', href: `${base}/check-in` },
    { id: 'vitals', label: 'Weigh-in and vitals', icon: 'scale', href: `${base}/vitals/new` },
    {
      id: 'goal',
      label: d.goal === null ? 'Set goal' : 'Edit goal',
      icon: 'target',
      href: `${base}/goal/new`,
    },
    { id: 'dietary', label: 'Edit dietary profile', icon: 'food', href: `${base}/dietary` },
    { id: 'plan', label: 'View plan', icon: 'doc', href: `${base}/plan` },
    { id: 'note', label: 'Add note', icon: 'note' },
  ];
  if (digits !== '')
    items.push({
      id: 'whatsapp',
      label: 'Open WhatsApp',
      icon: 'phone',
      small: 'Opens outside GymOS',
      href: `https://wa.me/${digits}`,
    });
  items.push(
    !signed
      ? {
          id: 'pdf',
          label: 'Download intake PDF',
          icon: 'dl',
          small: 'Ready once the intake is signed',
          disabled: true,
        }
      : pdf.pending
        ? { id: 'pdf', label: 'Preparing intake PDF…', icon: 'dl', disabled: true, busy: true }
        : pdf.failed !== null
          ? { id: 'pdf', label: 'Download intake PDF', icon: 'dl', small: pdf.failed }
          : { id: 'pdf', label: 'Download intake PDF', icon: 'dl' },
  );
  return items;
};

/**
 * Whether Escape leaves the client page: not when something already handled it (the command palette closes on
 * Escape with `preventDefault`), nor from a field or under an open sheet or dialog, whose own Escape wins.
 */
export const escapeGoesBack = (e: {
  defaultPrevented: boolean;
  field: boolean;
  overlay: boolean;
}): boolean => !e.defaultPrevented && !e.field && !e.overlay;
