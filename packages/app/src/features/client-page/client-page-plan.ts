import type { ClientDetail, ProgressSeries } from '@gymos/contracts';
import { formatRestrictionLabel, macroEnergyShares } from '@gymos/core/nutrition';
import type { UnitPrefs } from '@gymos/core/units';
import { ACTIVITY_LEVELS } from '../../lib/activity-levels';
import { formatShortDate } from '../../lib/format/dates';
import { weeklyText, weightText } from '../../lib/format/units';
import { CLIENTS_GOAL } from '../clients/clients-copy';
import { currentPlanOf, dateWords } from './client-page-view';

const CHIP = {
  PUBLISHED: { label: 'Published', dot: 'filled' },
  DRAFT: { label: 'Draft', dot: 'hollow' },
  NEEDS_REVIEW: { label: 'Needs review', dot: 'hollow' },
} as const;
const hasPlanChip = (
  status: ClientDetail['plans'][number]['status'],
): status is keyof typeof CHIP => status in CHIP;

const RATE = {
  CONSERVATIVE: 'Conservative',
  STANDARD: 'Standard',
  AGGRESSIVE: 'Aggressive',
} as const;
const thousands = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });

export type PlanBlock =
  | {
      kind: 'plan';
      version: number;
      chip: { label: string; dot: 'filled' | 'hollow' };
      since: string | null;
      kcal: string;
      /** Each macro's grams as the API returned them, with its energy in kcal, which sets the bar's widths. */
      macros: readonly { id: 'protein' | 'carbs' | 'fat'; grams: number; kcal: number }[];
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
          line: 'A draft is built from the goal and the dietary profile, with options for each meal.',
          action: 'Generate draft plan',
          href: `${base}/plan`,
        };
  const t = p.targets;
  const e = macroEnergyShares(t);
  const live = d.plans.find((x) => x.status === 'PUBLISHED' && x.id !== p.id);
  if (!hasPlanChip(p.status)) throw new Error(`planBlock: current plan has status ${p.status}`);
  const chip = CHIP[p.status];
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
      { id: 'protein', grams: t.proteinG, kcal: e.protein.kcal },
      { id: 'carbs', grams: t.carbsG, kcal: e.carbs.kcal },
      { id: 'fat', grams: t.fatG, kcal: e.fat.kcal },
    ],
    fibreG: t.fiberG,
    barName: `Split of the macros' energy: protein ${e.protein.pct} percent, carbohydrate ${e.carbs.pct} percent, fat ${e.fat.pct} percent`,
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
        ? { label: 'View plan', primary: false }
        : { label: p.status === 'DRAFT' ? 'Review draft' : 'Review plan', primary: true },
    href: `${base}/plan`,
  };
};

/** The Goal well's rows (5.9 side); null without a goal. */
export const planGoalRows = (d: ClientDetail, today: string, units: UnitPrefs) => {
  const g = d.goal;
  if (g === null) return null;
  const weekly = g.expectedWeeklyDeltaKg;
  const activity = ACTIVITY_LEVELS.find((l) => Number(l.value) === d.client.activityLevel);
  return [
    { label: 'Objective', value: CLIENTS_GOAL[g.preset] },
    {
      label: 'Pace',
      value: `${RATE[g.rate]}${weekly === 0 ? '' : `, ${weeklyText(weekly, units)}`}`,
    },
    {
      label: 'Start',
      value: `${weightText(g.startWeightKg, units)}, ${formatShortDate(g.startDate, today)}`,
    },
    ...(g.targetWeightKg === null
      ? []
      : [{ label: 'Target', value: weightText(g.targetWeightKg, units) }]),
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
