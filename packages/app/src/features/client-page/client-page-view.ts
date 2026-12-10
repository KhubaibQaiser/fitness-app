import type { ClientDetail, ProgressCheckIn, ProgressSeries } from '@gymos/contracts';
import { formatRestrictionLabel } from '@gymos/core/nutrition';
import type { GdIconName, GdWeighIn } from '@gymos/ui';
import { clientsWeights } from '../clients/clients-card-data';
import { CLIENTS_ADHERENCE, CLIENTS_GOAL, clientsDate } from '../clients/clients-copy';
import { FLAG_FALLBACK, FLAG_SENTENCE, NOBODY } from '../today-deck/today-deck-data';

/** A sentence in parts, the key phrase and figures bold (design 5.4, 5.5). */
export type Sentence = readonly { text: string; bold?: true }[];
export const sentenceText = (s: Sentence): string => s.map((p) => p.text).join('');

export type Family = 'flag' | 'overdue' | 'draft' | 'clear';
export type StateColor = 'flag' | 'over' | 'draft' | 'ink2';

/** What the strip says (5.1): the first step's icon and words, or "On track". */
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

export type DetailRow = {
  label: string;
  value: string;
  chip?: { label: string; dot: 'filled' | 'hollow' };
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
const PLAN_CHIP = {
  PUBLISHED: { label: 'Published', dot: 'filled' },
  DRAFT: { label: 'Draft', dot: 'hollow' },
  NEEDS_REVIEW: { label: 'Needs review', dot: 'hollow' },
} as const;

const DAY_MS = 86_400_000;
const dayNo = (iso: string): number => Date.parse(`${iso.slice(0, 10)}T00:00:00Z`) / DAY_MS;
const isoOf = (n: number): string => new Date(n * DAY_MS).toISOString().slice(0, 10);
/** "Sat 21 Nov", "Today"; the year added when it is not this year (5.4). */
const dateWords = (iso: string, today: string, inSentence = false): string => {
  const words = clientsDate(iso, today, inSentence ? 'inSentence' : undefined);
  const year = iso.slice(0, 4);
  return /\d/.test(words) && year !== today.slice(0, 4) ? `${words} ${year}` : words;
};
const kg = (n: number): string => `${n.toFixed(1)} kg`;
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

const redFlag = (flagged: ProgressCheckIn, today: string, base: string): Step => {
  const code = flagged.verdictReasons?.find((r) => r.code === 'RED_FLAG')?.flag;
  const date = dateWords(flagged.date, today, true);
  // The prototype's words for weight loss (5.4); any other flag takes Today's words (O200, Today doc 12.2).
  const sentence: Sentence =
    (code === undefined || code === 'RAPID_LOSS') &&
    flagged.changeKg !== null &&
    flagged.changeKg < 0
      ? [
          { text: `${(FLAG_SENTENCE.RAPID_LOSS ?? FLAG_FALLBACK).replace('{date}', date)}: ` },
          { text: `${Math.abs(flagged.changeKg).toFixed(1)} kg in 7 days`, bold: true },
          { text: `.${NOBODY}` },
        ]
      : [
          {
            text: `${((code === undefined ? undefined : FLAG_SENTENCE[code]) ?? FLAG_FALLBACK).replace('{date}', date)}.${NOBODY}`,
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
const stepsOf = (d: ClientDetail, checkIns: ProgressCheckIn[], today: string): Step[] => {
  const base = `/clients/${d.client.id}`;
  const out: Step[] = [];
  // The last eight check-ins are "recent", as the detail's `recentCheckIns`; the red flag stays until reviewed (O207 item 4).
  const flagged = checkIns
    .slice(-8)
    .reverse()
    .find((c) => c.verdict === 'REFER_REVIEW');
  if (flagged !== undefined) out.push(redFlag(flagged, today, base));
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
            text: 'No meal plan yet. A 7-day draft is built from the goal and the dietary profile.',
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

/** The metric's caption (5.5); null without a weigh-in. */
const metricOf = (d: ClientDetail, weighed: { date: string }[], today: string) => {
  const last = weighed.at(-1);
  if (d.latestWeightKg === null || last === undefined) return null;
  const num = d.latestWeightKg.toFixed(1);
  if (weighed.length === 1)
    return { num, caption: `first weigh-in, ${dateWords(last.date, today, true)}` };
  if (d.goal === null)
    return { num, caption: `latest weigh-in, ${dateWords(last.date, today, true)}` };
  const change = Math.round((d.latestWeightKg - d.goal.startWeightKg) * 10) / 10;
  return {
    num,
    caption:
      change === 0
        ? 'no change since the goal began'
        : `${change < 0 ? '−' : '+'}${Math.abs(change).toFixed(1)} kg since the goal began`,
  };
};

/** The pace sentence (5.5), with client-journey.ts's rules: the planned weight held at the target, 0.25 kg. */
const paceOf = (d: ClientDetail, weighIns: number, today: string): Sentence | null => {
  const g = d.goal;
  const w = d.latestWeightKg;
  const target = g?.targetWeightKg ?? null;
  if (g === null || target === null || w === null || weighIns === 0) return null;
  const rem = Math.round((target - w) * 10) / 10;
  const a = Math.abs(rem).toFixed(1);
  const weekly = g.expectedWeeklyDeltaKg;
  if (weekly === 0)
    return rem === 0
      ? [{ text: 'Right on the ' }, { text: kg(target), bold: true }, { text: ' goal.' }]
      : [
          { text: 'Holding ' },
          { text: `${a} kg`, bold: true },
          { text: ` ${rem < 0 ? 'over' : 'under'} the ${kg(target)} goal.` },
        ];
  if (rem === 0 || Math.sign(rem) !== Math.sign(weekly))
    return [{ text: 'The ' }, { text: kg(target), bold: true }, { text: ' goal is reached.' }];
  if (weighIns < 2)
    return [{ text: `${a} kg`, bold: true }, { text: ` to the goal of ${kg(target)}.` }];
  const weeks = Math.max(0, (dayNo(today) - dayNo(g.startDate)) / 7);
  const raw = g.startWeightKg + weekly * weeks;
  const planned = weekly < 0 ? Math.max(target, raw) : Math.min(target, raw);
  const diff = Math.round((w - planned) * Math.sign(weekly) * 10) / 10;
  const head = [{ text: `${a} kg`, bold: true as const }, { text: ' to go. ' }];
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
    { text: `${Math.abs(diff).toFixed(1)} kg`, bold: true },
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
export const clientPageView = (d: ClientDetail, s: ProgressSeries) => {
  const today = s.today;
  const checkIns = s.events.filter((e): e is ProgressCheckIn => e.kind === 'CHECK_IN');
  const weighed = s.events.filter((e) => e.kind !== 'PLAN_PUBLISHED' && e.weightKg !== null);
  const steps = stepsOf(d, checkIns, today);
  const next = checkIns.find((c) => c.status === 'DUE' && dayNo(c.date) > dayNo(today));
  const done = checkIns.filter((c) => c.status === 'COMPLETED').at(-1);
  const plan = currentPlanOf(d.plans);
  const details: DetailRow[] = [];
  if (d.goal !== null)
    details.push({
      label: 'Goal',
      value: `${CLIENTS_GOAL[d.goal.preset]}${d.goal.expectedWeeklyDeltaKg === 0 ? '' : `, ${Math.abs(d.goal.expectedWeeklyDeltaKg)} kg a week`}`,
    });
  if (done !== undefined)
    details.push({ label: 'Last check-in', value: dateWords(done.date, today) });
  const adherence =
    done?.adherenceRating == null ? '' : (CLIENTS_ADHERENCE[done.adherenceRating] ?? '');
  if (adherence !== '') details.push({ label: 'Adherence', value: adherence });
  // On a calm client the calm line says the next check-in, so the well does not (the owner's edit on v1).
  if (next !== undefined && steps.length > 0)
    details.push({ label: 'Next check-in', value: dateWords(next.date, today) });
  if (plan !== undefined && plan.status in PLAN_CHIP)
    details.push({
      label: 'Plan',
      value: `Version ${plan.version}`,
      chip: PLAN_CHIP[plan.status as keyof typeof PLAN_CHIP],
    });
  const weighIns: GdWeighIn[] = clientsWeights(s);
  return {
    steps,
    state: steps[0] ?? ON_TRACK,
    calmNext: next === undefined ? null : `Next check-in ${dateWords(next.date, today, true)}`,
    safety: safetyOf(d),
    metric: metricOf(d, weighed, today),
    pace: paceOf(d, weighed.length, today),
    weighIns,
    details,
    /** The current plan, for the old Plan section (until PR 3). */
    plan,
  };
};

export type ClientPageView = ReturnType<typeof clientPageView>;

export type MenuItem = {
  id: 'checkin' | 'vitals' | 'goal' | 'dietary' | 'plan' | 'whatsapp' | 'pdf';
  label: string;
  icon: GdIconName;
  small?: string;
  /** In-app screen, or the WhatsApp address (opens outside GymOS). The PDF row runs a download instead. */
  href?: string;
  disabled?: true;
};

/**
 * The More menu's rows (5.11), in order. "Add note" waits for the notes pull request (no screen exists for it
 * yet); the WhatsApp row only with a phone number.
 */
export const clientPageMenu = (
  d: ClientDetail,
  pdf: { pending: boolean; failed: boolean },
): MenuItem[] => {
  const base = `/clients/${d.client.id}`;
  const digits = d.client.phone === null ? '' : d.client.phone.replace(/[^\d]/g, '');
  const signed = isSigned(d.client.intake);
  const items: MenuItem[] = [
    { id: 'checkin', label: 'Log check-in', icon: 'check', href: `${base}/check-in` },
    { id: 'vitals', label: 'Log weigh-in and vitals', icon: 'scale', href: `${base}/vitals/new` },
    {
      id: 'goal',
      label: d.goal === null ? 'Set goal' : 'Edit goal',
      icon: 'target',
      href: `${base}/goal/new`,
    },
    { id: 'dietary', label: 'Edit dietary profile', icon: 'food', href: `${base}/dietary` },
    { id: 'plan', label: 'Open plan', icon: 'doc', href: `${base}/plan` },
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
        ? // The shipped menu's words while the PDF is prepared (not drawn, open point 7).
          { id: 'pdf', label: 'Preparing Client Intake PDF…', icon: 'dl', disabled: true }
        : pdf.failed
          ? {
              id: 'pdf',
              label: 'Download intake PDF',
              icon: 'dl',
              small: "Couldn't prepare the PDF. Try again.",
            }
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
