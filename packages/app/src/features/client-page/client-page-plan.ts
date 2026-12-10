import type { ClientDetail, ProgressSeries } from '@gymos/contracts';
import { formatRestrictionLabel, KCAL_PER_G } from '@gymos/core/nutrition';
import { ACTIVITY_LEVELS } from '../../lib/activity-levels';
import { formatShortDate } from '../../lib/format/dates';
import { CLIENTS_GOAL } from '../clients/clients-copy';
import { currentPlanOf, dateWords } from './client-page-view';

const CHIP = {
  PUBLISHED: { label: 'Published', dot: 'filled' },
  DRAFT: { label: 'Draft', dot: 'hollow' },
  NEEDS_REVIEW: { label: 'Needs review', dot: 'hollow' },
} as const;
const RATE = {
  CONSERVATIVE: 'Conservative',
  STANDARD: 'Standard',
  AGGRESSIVE: 'Aggressive',
} as const;
const thousands = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
const kg = (n: number) => `${n.toFixed(1)} kg`;

export type PlanBlock =
  | {
      kind: 'plan';
      version: number;
      chip: { label: string; dot: 'filled' | 'hollow' };
      since: string | null;
      kcal: string;
      /** Each macro's grams as the API returned them, with its share of the energy for the bar's widths. */
      macros: readonly { id: 'protein' | 'carbs' | 'fat'; grams: number; share: number }[];
      fibreG: number;
      barName: string;
      line: { text: string; warn: boolean } | null;
      action: { label: string; primary: boolean };
      href: string;
    }
  | {
      kind: 'empty';
      icon: 'doc' | 'target';
      title: string;
      line: string;
      action: string;
      href: string;
    };

/**
 * Plan's main block (design 5.9) for the current plan (the first NEEDS_REVIEW, else DRAFT, else PUBLISHED). Every
 * kcal and gram is the plan's `targets` as the API returned them (the engine's numbers); the macro bar's widths are
 * those grams in energy with core's `KCAL_PER_G` (4, 4, 9), never a new figure. Actions open the plan screens.
 */
export const planBlock = (d: ClientDetail, s: ProgressSeries): PlanBlock => {
  const today = s.today;
  const base = `/clients/${d.client.id}`;
  const p = currentPlanOf(d.plans);
  if (p === undefined)
    return d.goal === null
      ? {
          kind: 'empty',
          icon: 'target',
          title: 'A plan starts with a goal',
          line: 'Targets and plans are worked out from it.',
          action: 'Set goal',
          href: `${base}/goal/new`,
        }
      : {
          kind: 'empty',
          icon: 'doc',
          title: 'No meal plan yet',
          line: 'A 7-day draft is built from the goal and the dietary profile.',
          action: 'Generate draft plan',
          href: `${base}/plan`,
        };
  const t = p.targets;
  const energy = [
    t.proteinG * KCAL_PER_G.protein,
    t.carbsG * KCAL_PER_G.carbs,
    t.fatG * KCAL_PER_G.fat,
  ] as const;
  const total = energy[0] + energy[1] + energy[2];
  const share = (e: number) => (total > 0 ? e / total : 0);
  const pct = (e: number) => Math.round(share(e) * 100);
  const live = d.plans.find((x) => x.status === 'PUBLISHED' && x.id !== p.id);
  if (!(p.status in CHIP)) throw new Error(`planBlock: current plan has status ${p.status}`);
  const chip = CHIP[p.status as keyof typeof CHIP];
  // The publish day in the client's outlet, from the progress series (the instant's UTC day can differ).
  const published = s.events.find((e) => e.kind === 'PLAN_PUBLISHED' && e.version === p.version);
  return {
    kind: 'plan',
    version: p.version,
    chip,
    since:
      p.status === 'PUBLISHED' && published !== undefined
        ? `since ${dateWords(published.date, today, true)}`
        : null,
    kcal: thousands.format(t.kcal),
    macros: [
      { id: 'protein', grams: t.proteinG, share: share(energy[0]) },
      { id: 'carbs', grams: t.carbsG, share: share(energy[1]) },
      { id: 'fat', grams: t.fatG, share: share(energy[2]) },
    ],
    fibreG: t.fiberG,
    barName: `Share of the day's energy: protein ${pct(energy[0])} percent, carbohydrate ${pct(energy[1])} percent, fat ${pct(energy[2])} percent`,
    line:
      p.status === 'NEEDS_REVIEW'
        ? {
            text: 'The dietary profile changed. The plan is blocked until you review it.',
            warn: true,
          }
        : p.status === 'DRAFT'
          ? {
              text: `The client cannot see this version until you publish.${live === undefined ? '' : ` Version ${live.version} stays live until then.`}`,
              warn: false,
            }
          : null,
    action:
      p.status === 'PUBLISHED'
        ? { label: 'Open plan', primary: false }
        : { label: p.status === 'DRAFT' ? 'Review draft' : 'Review plan', primary: true },
    href: `${base}/plan`,
  };
};

/** The Goal well's rows (5.9 side); null without a goal. */
export const planGoalRows = (d: ClientDetail, today: string) => {
  const g = d.goal;
  if (g === null) return null;
  const weekly = g.expectedWeeklyDeltaKg;
  const activity = ACTIVITY_LEVELS.find((l) => Number(l.value) === d.client.activityLevel);
  return [
    { label: 'Objective', value: CLIENTS_GOAL[g.preset] },
    {
      label: 'Pace',
      value: `${RATE[g.rate]}${weekly === 0 ? '' : `, ${Math.abs(weekly)} kg a week`}`,
    },
    { label: 'Start', value: `${kg(g.startWeightKg)}, ${formatShortDate(g.startDate, today)}` },
    ...(g.targetWeightKg === null ? [] : [{ label: 'Target', value: kg(g.targetWeightKg) }]),
    ...(activity === undefined ? [] : [{ label: 'Activity', value: activity.label }]),
  ];
};

/** The Dietary profile well's groups in order (5.9 side): severe allergies, restrictions, preferences. */
export const planDietGroups = (d: ClientDetail) => {
  const all = d.dietaryProfile?.restrictions ?? [];
  const words = (rs: typeof all) => rs.map((r) => formatRestrictionLabel(r.code));
  return [
    {
      id: 'severe',
      label: 'Severe allergy, kept out of every plan',
      severe: true,
      tags: words(all.filter((r) => r.type === 'ALLERGY_SEVERE')),
    },
    {
      id: 'restrictions',
      label: 'Restrictions',
      severe: false,
      tags: words(all.filter((r) => r.type !== 'ALLERGY_SEVERE' && r.type !== 'PREFERRED')),
    },
    {
      id: 'prefers',
      label: 'Prefers',
      severe: false,
      tags: words(all.filter((r) => r.type === 'PREFERRED')),
    },
  ].filter((x) => x.tags.length > 0);
};
