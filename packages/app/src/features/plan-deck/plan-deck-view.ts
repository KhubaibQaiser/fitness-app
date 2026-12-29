import { ApiError, isTimeout } from '@gymos/contracts';
import type {
  ClientDetail,
  PlanDiff,
  PlanDrift,
  PlanItem,
  PlanResult,
  PlanSummary,
  PlanWithItems,
  Restriction,
} from '@gymos/contracts';
import { formatRestrictionLabel, macroEnergyShares } from '@gymos/core/nutrition';
import { DRAFT_MAY_BE_READY, hasFirstTryArrived, lostSaveCause } from '../../api/lost-save';
import { foodRuleSentences } from '../../lib/food-rule-words';
import { daysAgo, formatDate, NBSP } from '../../lib/format/dates';
import { amountText } from './plan-deck-amount';
import { answeredFood, type DrawnFood, type DrawnPlan } from './plan-deck-drawn';
import { reasonLine } from './plan-deck-reason';
import { RULE_MARK, RULE_STATE, ruleSub } from './plan-deck-rules';

export const thousands = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
export const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F', 'G'] as const;
export const MOST_OPTIONS = 3;
export const MEAL_NAME = {
  breakfast: 'Breakfast',
  lunch: 'Lunch',
  dinner: 'Dinner',
  snack: 'Snack',
} as const;
export const mealNames = (slots: readonly PlanItem['mealSlot'][]): string[] => {
  const hasTwoSnacks = slots.filter((slot) => slot === 'snack').length > 1;
  return slots.map((slot, at) =>
    slot !== 'snack' || !hasTwoSnacks
      ? MEAL_NAME[slot]
      : slots.indexOf('snack') === at
        ? 'Morning snack'
        : 'Afternoon snack',
  );
};
const MINUS = '−';

/** "+7%", "−7%" with a true minus (14.3), "0%". */
export const signedPct = (n: number): string =>
  `${n > 0 ? '+' : n < 0 ? MINUS : ''}${Math.abs(Math.round(n))}%`;

export const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;
export const andList = (words: readonly string[]) =>
  words.length <= 1
    ? (words[0] ?? '')
    : `${words.slice(0, -1).join(', ')} and ${words[words.length - 1] ?? ''}`;
export const allergenWord = (code: string) => formatRestrictionLabel(code).toLowerCase();

type Tone = 'in' | 'off' | 'allergy';

export type PlanDeckSheetRow = {
  id: string;
  name: string;
  kcal: number | null;
  amount: number | null;
  unit: PlanItem['unit'];
  allergen: string | null;
  isOpen?: true;
  refused?: string;
};

export type PlanDeckSheetEdit = {
  mealIndex: number;
  mealSlot: PlanItem['mealSlot'];
  option: number;
  letter: string;
  only: boolean;
  blocked: Readonly<Record<string, string>>;
};

export type PlanDeckSheet = {
  title: string;
  hint: string | null;
  rows: readonly PlanDeckSheetRow[];
  /** `none`: the option has no range check, so the total claims neither in nor out of range. */
  total: { tone: Tone | 'none'; text: string; kcal: number | null; fitTo?: string };
  isOpen?: true;
  edit: PlanDeckSheetEdit | null;
};

/** A food on its own line (direction A, O401): the amount, the name, and its change from the live version. */
export type PlanDeckFood = {
  key: string;
  amount: string;
  name: string;
  change: null | { kind: 'new' } | { kind: 'was'; was: string };
};

export type PlanDeckOption = {
  key: string;
  letter: string;
  foods: readonly PlanDeckFood[];
  /** Foods the live version had and this draft dropped, struck through (shared 9.55). */
  removed: readonly { key: string; amount: string; name: string }[];
  sub: string | null;
  kcal: string;
  /** The meal's target for this option, "640" in "612 of about 640 kcal" (O417); null without one. */
  target: string | null;
  /** Its segment in the meal's option control (17.6): the name, and the problem it carries while hidden. */
  seg: { name: string; alert: 'over' | 'flag' | null };
  mark: { tone: Tone; text: string } | null;
  rangeWords: string;
  isOpen?: true;
  label: string;
  /** The draft's changes in words, read by assistive tech through `aria-describedby`; null with none. */
  changes: string | null;
  sheet: PlanDeckSheet;
};

export type PlanDeckMeal = {
  key: string;
  name: string;
  isSnack: boolean;
  aimKcal: string | null;
  options: readonly PlanDeckOption[];
  add: PlanDeckAdd | null;
};

export type PlanDeckAdd = {
  key: string;
  letter: string;
  hint: string;
  sheet: PlanDeckSheet & { edit: PlanDeckSheetEdit };
};

/** A row of "Versions and how they went" (5.6, v5 17.5): its dates, then how it went (5.11.1). */
export type PlanDeckVersionRow = {
  key: string;
  name: string;
  chip: { label: string; tone: 'live' | 'flag' | 'draft' } | null;
  line: string;
  /** The open draft, first and disabled. */
  draft: boolean;
  hint?: string;
};

export type PlanDeckView = ReturnType<typeof planDeckView>;

const CHIP = {
  PUBLISHED: { label: 'Live', tone: 'live' },
  NEEDS_REVIEW: { label: 'Needs review', tone: 'flag' },
  DRAFT: { label: 'Draft', tone: 'draft' },
  SUPERSEDED: { label: 'Replaced', tone: 'draft' },
  ARCHIVED: { label: 'Archived', tone: 'draft' },
} as const;

export type PlanDeckWent = Pick<PlanResult, 'from' | 'to'> & { words: string };

const NOT_READ: ReadonlyMap<string, PlanDeckWent> = new Map();

const liveEnergyLine = (
  plans: readonly PlanSummary[],
  shown: PlanWithItems['plan'],
  from: PlanDiff['live'],
): string | null => {
  const live = plans.find((p) => p.id === from?.id);
  if (live === undefined || shown.checkIn !== null || live.targets.kcal === shown.targets.kcal)
    return null;
  return `Live plan, version ${live.version}: ${thousands.format(live.targets.kcal)} kcal a day`;
};

/** "3 days", "5 weeks": whole weeks once a week has passed. */
const span = (from: string, to: string | null, now: Date): string => {
  const d = Math.max(0, daysAgo(from, now) - (to === null ? 0 : daysAgo(to, now)));
  return d < 7 ? plural(d, 'day') : plural(Math.floor(d / 7), 'week');
};

/**
 * Versions (5.6, 17.5): shown once a version has been published, newest first. The live row opens "Since {date}",
 * a replaced one "{from} to {to}", the next publish being its end; an open draft comes first. Discarded drafts are
 * not versions the client had, so they are left out.
 */
const versionRows = (
  plans: ClientDetail['plans'],
  shown: PlanWithItems['plan'],
  now: Date,
  /** The live version the shown draft is compared with (its diff); null when there is none or no diff. */
  liveVersion: number | null,
  went: ReadonlyMap<string, PlanDeckWent>,
): PlanDeckVersionRow[] | null => {
  if (!plans.some((v) => v.publishedAt !== null)) return null;
  const newest = [...plans].sort((a, b) => b.version - a.version);
  return newest.flatMap((v, i): PlanDeckVersionRow[] => {
    const name = `Version ${v.version}`;
    if (v.status === 'DRAFT') {
      const checkIn = v.id === shown.id ? shown.checkIn : null;
      return [
        {
          key: v.id,
          name,
          chip: CHIP.DRAFT,
          line:
            checkIn !== null
              ? `From the ${formatDate(checkIn.scheduledFor).replaceAll(' ', NBSP)} check-in, not published yet`
              : v.id === shown.id && liveVersion !== null
                ? `From version ${liveVersion}, not published yet`
                : 'Not published yet',
          draft: true,
        },
      ];
    }
    if (v.publishedAt === null) return [];
    const how = went.get(v.id);
    const current = v.status === 'PUBLISHED' || v.status === 'NEEDS_REVIEW';
    const next = [...newest.slice(0, i)].reverse().find((n) => n.publishedAt !== null);
    const { from, to } = how ?? {
      from: v.publishedAt,
      to: current ? null : (next?.publishedAt ?? null),
    };
    const start = formatDate(from).replaceAll(' ', NBSP);
    const end = to === null ? null : formatDate(to).replaceAll(' ', NBSP);
    const dates = `${end === null ? `Since ${start}` : `${start} to ${end}`} · ${span(from, to, now)}`;
    return [
      {
        key: v.id,
        name,
        chip: v.status === 'PUBLISHED' || v.status === 'NEEDS_REVIEW' ? CHIP[v.status] : null,
        line: how === undefined ? dates : `${dates} · ${how.words}`,
        draft: false,
        ...(how === undefined
          ? {}
          : {
              hint: `${start} to ${end ?? 'today'}, ${span(from, to, now)} at ${thousands.format(v.targets.kcal)}${NBSP}kcal a day.`,
            }),
      },
    ];
  });
};

const amountBefore = (c: PlanDiff['entries'][number]): string | null =>
  c.unit === undefined || c.fromAmount === undefined
    ? null
    : amountText(c.foodName, c.fromAmount, c.unit);
export const foodAmount = (
  i: Pick<DrawnFood, 'foodName' | 'unit'> & { amount: number | null },
): string => (i.amount === null ? '–' : amountText(i.foodName, i.amount, i.unit));
export const foodText = (i: Parameters<typeof foodAmount>[0]) =>
  i.amount === null ? i.foodName : `${foodAmount(i)} ${i.foodName}`;
export const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** The meals in order: the plan's pattern from the API, else the meals its items hold. */
export const mealsOf = (p: PlanWithItems) =>
  p.meals.length > 0
    ? p.meals.map((m) => ({ mealIndex: m.mealIndex, slot: m.mealSlot, about: m.aboutKcal }))
    : [...new Map(p.items.map((i) => [i.mealIndex, i.mealSlot] as const))]
        .sort((a, b) => a[0] - b[0])
        .map(([mealIndex, slot]) => ({ mealIndex, slot, about: null }));

/** The safety line (5.2): the client's severe allergies, or null. */
export const planSafety = (detail: ClientDetail): string | null => {
  const severe = (detail.dietaryProfile?.restrictions ?? []).filter(
    (r) => r.type === 'ALLERGY_SEVERE',
  );
  return severe.length === 0
    ? null
    : `Severe allergy: ${severe.map((r) => allergenWord(r.code)).join(', ')}. Kept out of every plan.`;
};

/**
 * The Plan screen's words and figures (docs/revamp/design/plan/design.md 5.1 to 5.8) for one version, its
 * drift and the client. Every energy and percentage is the API's (the engine's); this only formats them.
 */
const ALLERGEN_KINDS: Partial<Record<Restriction['type'], string>> = {
  ALLERGY_SEVERE: 'a severe allergy',
  ALLERGY_MILD: 'a mild allergy',
  INTOLERANCE: 'an intolerance',
};

export const blockedAllergens = (
  checkedAgainst: readonly string[],
  restrictions: readonly Restriction[],
): Record<string, string> =>
  Object.fromEntries(
    checkedAgainst.map((code) => {
      const kinds = restrictions
        .filter((r) => r.code === `allergen:${code}`)
        .map((r) => ALLERGEN_KINDS[r.type]);
      const kind = Object.values(ALLERGEN_KINDS).find((k) => kinds.includes(k));
      return [code, `${allergenWord(code)}, ${kind ?? 'restricted'} for this client`];
    }),
  );

export type RefusedByServer = {
  id: string;
  allergen: string | null;
  title: string;
  isFromSave: boolean;
};

const refusedWords = (
  { allergen, title, isFromSave }: RefusedByServer,
  blocked: Readonly<Record<string, string>>,
) => {
  const why = allergen === null ? title : `contains ${blocked[allergen] ?? allergenWord(allergen)}`;
  const small = why.charAt(0).toLowerCase() + why.slice(1);
  return {
    row: isFromSave ? `Refused: ${small}.` : `${capital(why)}.`,
    after: allergen === null ? `: ${small}.` : ` ${small}.`,
  };
};

export const refusedRow = (
  { allergen, title }: Pick<RefusedByServer, 'allergen' | 'title'>,
  blocked: Readonly<Record<string, string>>,
): string => refusedWords({ id: '', allergen, title, isFromSave: false }, blocked).row;

export const planDeckView = ({
  detail,
  plan: p,
  drift: read,
  drawn,
  refused = null,
  diff = null,
  now = new Date(),
  went = NOT_READ,
}: {
  detail: ClientDetail;
  plan: PlanWithItems;
  drift: PlanDrift;
  drawn?: DrawnPlan | null;
  refused?: RefusedByServer | null;
  /** The draft's changes from the live version; marks show only on a draft that has one. */
  diff?: PlanDiff | null;
  /** Today, for the versions' spans; a test pins it. */
  now?: Date;
  went?: ReadonlyMap<string, PlanDeckWent>;
}) => {
  const t = p.plan.targets;
  const e = macroEnergyShares(t);
  const live = p.plan.status === 'PUBLISHED';
  const editable = p.plan.status === 'DRAFT' || p.plan.status === 'NEEDS_REVIEW';
  const restrictions = detail.dietaryProfile?.restrictions ?? [];
  const severe = restrictions.filter((r) => r.type === 'ALLERGY_SEVERE');
  const mild = restrictions.filter((r) => r.type === 'ALLERGY_MILD' || r.type === 'INTOLERANCE');
  const rules = restrictions.filter((r) =>
    ['RELIGIOUS', 'ETHICAL', 'MEDICAL', 'DISLIKE'].includes(r.type),
  );
  const drift = drawn?.drift ?? read;
  const all: readonly DrawnFood[] = drawn?.foods ?? p.items.map(answeredFood);
  const conflicts = drift.allergens.conflicts;
  const blocked = blockedAllergens(drift.allergens.checkedAgainst, restrictions);
  const failedOptions = new Set(
    [...conflicts, ...drift.ruleConflicts].map((c) => `${c.mealIndex}.${c.day}`),
  ).size;
  const tol = drift.kcalTolerancePct;
  const from = p.plan.status === 'DRAFT' && diff !== null ? diff.live : null;
  const changes = from === null || diff === null ? [] : diff.entries;

  const why = refused === null ? null : refusedWords(refused, blocked);

  const pattern = mealsOf(p);
  const names = mealNames(pattern.map((m) => m.slot));
  const meals = pattern.map((m, place): PlanDeckMeal => {
    const name = names[place] ?? MEAL_NAME[m.slot];
    const mine = all.filter((i) => i.mealIndex === m.mealIndex);
    const optionNos = [...new Set(mine.map((i) => i.day))].sort((a, b) => a - b);
    const options = optionNos.map((n, at): PlanDeckOption => {
      const items = mine.filter((i) => i.day === n).sort((a, b) => a.position - b.position);
      const d = drift.options.find((o) => o.mealIndex === m.mealIndex && o.option === n);
      // Impossible from the screen: `driftCovers` guards the saved plan, and `drawnPlan` opens an option without a figure.
      const isOpen = drawn?.open.has(`${m.mealIndex}.${n}`) === true;
      if (d === undefined && !isOpen)
        throw new Error(`planDeckView: no drift for meal ${m.mealIndex} option ${n}`);
      const letter = LETTERS[at] ?? String(n);
      const bad = conflicts.filter((c) => c.mealIndex === m.mealIndex && c.day === n);
      const allergen = bad[0] === undefined ? null : allergenWord(bad[0].allergen);
      const broken = drift.ruleConflicts.filter((c) => c.mealIndex === m.mealIndex && c.day === n);
      const kcal = d === undefined ? '–' : thousands.format(d.kcal);
      const aboutKcal = d === undefined ? m.about : d.aboutKcal;
      const target = aboutKcal === null ? null : thousands.format(aboutKcal);
      const isRefused = refused !== null && items.some((i) => i.id === refused.id);
      const figure = target === null ? kcal : `${kcal} of about ${target}`;
      // Calories within the tolerance but not in range: a macro is off. No percentage then (owner O404: the
      // kcal's "+3%" or "0%" would say nothing true); naming the macro is part 3's.
      const inRange = d?.inRange === true;
      const offPct = d?.offPct ?? null;
      const macrosOff = !inRange && offPct !== null && Math.abs(offPct) <= tol;
      const mark =
        allergen !== null
          ? { tone: 'allergy' as const, text: 'allergy' }
          : broken.length > 0
            ? { tone: 'allergy' as const, text: RULE_MARK }
            : inRange
              ? { tone: 'in' as const, text: 'in range' }
              : macrosOff
                ? { tone: 'off' as const, text: 'macros off' }
                : offPct !== null
                  ? { tone: 'off' as const, text: signedPct(offPct) }
                  : null;
      // `offPct` is null when the plan has no generation to check against: say so, never "out of range" (ADR-0001).
      const state =
        allergen !== null
          ? 'contains an allergen'
          : broken.length > 0
            ? RULE_STATE
            : inRange
              ? 'in range'
              : offPct === null
                ? 'not checked against its range'
                : macrosOff
                  ? 'calories in range, macros out of range'
                  : 'out of range';
      const optionChanges = changes.filter(
        (c) => c.mealIndex === m.mealIndex && c.slot === m.slot && c.option === n,
      );
      const changeOf = (i: DrawnFood): PlanDeckFood['change'] => {
        // The server keys an entry on meal, slot, option and food: match slot and food, and skip a food held twice
        // in the option, where one entry cannot say which row it is for.
        const same = (e: PlanDiff['entries'][number]) =>
          e.slot === i.mealSlot && e.foodId === i.foodId && e.kind !== 'removed';
        if (items.filter((x) => x.mealSlot === i.mealSlot && x.foodId === i.foodId).length > 1)
          return null;
        const c = optionChanges.find(same);
        if (c === undefined) return null;
        if (c.kind === 'added') return { kind: 'new' };
        const was = amountBefore(c);
        return was === null || was === foodAmount(i) ? null : { kind: 'was', was };
      };
      const foods = items.map((i) => ({
        key: i.id,
        amount: foodAmount(i),
        name: capital(i.foodName),
        change: changeOf(i),
      }));
      const removed = optionChanges
        .filter((c) => c.kind === 'removed')
        .map((c) => ({
          key: c.foodId,
          amount: amountBefore(c) ?? '',
          name: capital(c.foodName),
        }));
      const changeWords = [
        ...foods.flatMap((f) =>
          f.change === null
            ? []
            : [`${f.name}, ${f.change.kind === 'new' ? 'new' : `was ${f.change.was}`}`],
        ),
        ...removed.map((f) => `${f.name}, removed`),
      ];
      const changed = foods.filter((f) => f.change !== null).length + removed.length;
      return {
        key: `${m.mealIndex}.${n}`,
        letter,
        foods,
        removed,
        sub:
          allergen !== null
            ? `Contains ${allergen}. Replace it before you publish.`
            : broken.length > 0
              ? ruleSub(broken)
              : null,
        kcal,
        target,
        seg: {
          name: `Option ${letter}, ${isRefused ? (refused.allergen === null ? RULE_STATE : 'contains an allergen') : state}`,
          alert: isRefused
            ? 'flag'
            : mark === null || mark.tone === 'in'
              ? null
              : mark.tone === 'off'
                ? 'over'
                : 'flag',
        },
        mark,
        rangeWords: state,
        ...(isOpen ? { isOpen } : {}),
        changes: changeWords.length === 0 ? null : `${changeWords.join('. ')}.`,
        label: `${name}, option ${letter}: ${items.map(foodText).join(', ')}. ${d === undefined ? '' : `${figure} kilocalories, `}${d === undefined ? capital(state) : state}${changed === 0 || from === null ? '' : `. ${plural(changed, 'change')} from version ${from.version}`}`,
        sheet: {
          title: `${name}, option ${letter}`,
          hint:
            m.about === null
              ? null
              : `This meal should come to about ${thousands.format(m.about)}${NBSP}kcal, give or take ${tol}%.${live ? ' A live plan cannot be edited. To change it, use Edit in the classic editor in the More menu.' : ''}`,
          rows: items.map((i) => {
            const hit = bad.find((c) => c.itemId === i.id && c.foodId === i.foodId);
            const breaks = broken.filter((c) => c.itemId === i.id && c.foodId === i.foodId);
            return {
              id: i.id,
              name: capital(i.foodName),
              kcal: i.kcal,
              amount: i.amount,
              unit: i.unit,
              allergen:
                hit === undefined
                  ? (foodRuleSentences(breaks)[0] ?? null)
                  : `Contains ${blocked[hit.allergen] ?? allergenWord(hit.allergen)}.`,
              ...(i.isOpen ? { isOpen: true as const } : {}),
              ...(why === null || refused?.id !== i.id ? {} : { refused: why.row }),
            };
          }),
          ...(isOpen ? { isOpen } : {}),
          total:
            d === undefined
              ? { tone: 'none', text: 'Not checked', kcal: null }
              : inRange
                ? { tone: 'in', text: 'In range', kcal: d.kcal }
                : offPct === null
                  ? { tone: 'none', text: 'Not checked', kcal: d.kcal }
                  : macrosOff
                    ? { tone: 'off', text: 'Macros out of range', kcal: d.kcal }
                    : {
                        tone: 'off',
                        text: `${offPct > 0 ? 'Over' : 'Under'} by ${Math.abs(Math.round(offPct))}%`,
                        kcal: d.kcal,
                        ...(m.about === null ? {} : { fitTo: thousands.format(m.about) }),
                      },
          edit: editable
            ? {
                mealIndex: m.mealIndex,
                mealSlot: m.slot,
                option: n,
                letter,
                only: optionNos.length < 2,
                blocked,
              }
            : null,
        },
      };
    });
    const about = m.about === null ? null : thousands.format(m.about);
    const aim =
      about === null
        ? ''
        : `${name} should come to about ${about}${NBSP}kcal, give or take ${tol}%.`;
    const next = Math.max(0, ...optionNos) + 1;
    const letter = options.length < MOST_OPTIONS ? LETTERS[options.length] : undefined;
    return {
      key: String(m.mealIndex),
      name,
      isSnack: m.slot === 'snack',
      aimKcal: about,
      options,
      add:
        !editable || letter === undefined
          ? null
          : {
              key: `${m.mealIndex}.${next}`,
              letter,
              hint: `${aim} Either way the option is checked against the client's allergies and rules.`.trim(),
              sheet: {
                title: `${name}, option ${letter}`,
                hint: `Add foods and set the amounts. ${aim}`.trim(),
                rows: [],
                total: { tone: 'none', text: 'Not checked', kcal: 0 },
                edit: {
                  mealIndex: m.mealIndex,
                  mealSlot: m.slot,
                  option: next,
                  letter,
                  only: options.length === 0,
                  blocked,
                },
              },
            },
    };
  });

  const refusedIn = meals
    .flatMap((m) => m.options.map((o) => ({ meal: m.name, o })))
    .flatMap(({ meal, o }) =>
      o.sheet.rows
        .filter((r) => r.refused !== undefined)
        .map((r) => ({
          key: o.key,
          id: r.id,
          line: `${r.name} in ${meal}, option ${o.letter}${why?.after ?? ''}`,
        })),
    )[0];

  const inConflict = [...new Set(conflicts.map((c) => allergenWord(c.allergen)))];
  const line =
    p.plan.status === 'NEEDS_REVIEW'
      ? {
          text:
            inConflict.length === 0
              ? 'The dietary profile changed. The plan is blocked until you review it.'
              : `The dietary profile changed: ${andList(inConflict)} ${inConflict.length === 1 ? 'was added as a severe allergy' : 'were added as severe allergies'}. The plan is blocked until you review it.`,
          warn: true,
        }
      : p.plan.status === 'DRAFT'
        ? {
            text: `${p.plan.checkIn === null && from !== null ? `Started from version ${from.version}. ` : ''}The client cannot see this version until you publish.`,
            warn: false,
          }
        : null;

  return {
    heading: p.plan.title ?? `Version ${p.plan.version}`,
    chip: CHIP[p.plan.status],
    // With a name, the number stays beside the chip (17.3); the dates are in Versions.
    version: p.plan.title === null ? null : `version ${p.plan.version}`,
    kcal: thousands.format(t.kcal),
    liveEnergy: liveEnergyLine(detail.plans, p.plan, from),
    macros: [
      { id: 'protein', grams: t.proteinG, kcal: e.protein.kcal },
      { id: 'carbs', grams: t.carbsG, kcal: e.carbs.kcal },
      { id: 'fat', grams: t.fatG, kcal: e.fat.kcal },
    ] as const,
    fibreG: t.fiberG,
    barName: `Share of the day's energy: protein ${e.protein.pct} percent, carbohydrate ${e.carbs.pct} percent, fat ${e.fat.pct} percent`,
    line,
    light:
      p.plan.status === 'NEEDS_REVIEW'
        ? ('flag' as const)
        : live
          ? ('clear' as const)
          : ('draft' as const),
    safety: planSafety(detail),
    refused: refusedIn ?? null,
    meals,
    versions: versionRows(detail.plans, p.plan, now, from?.version ?? null, went),
    keptOut: [
      severe.length > 0
        ? {
            label: 'Severe allergy',
            value: severe.map((r) => formatRestrictionLabel(r.code)).join(', '),
          }
        : {
            label: 'Allergies',
            value:
              mild.length === 0
                ? 'None recorded'
                : mild.map((r) => formatRestrictionLabel(r.code)).join(', '),
          },
      {
        label: 'Rules',
        value:
          rules.length === 0
            ? 'None recorded'
            : rules.map((r) => formatRestrictionLabel(r.code)).join(', '),
      },
      {
        label: 'Checked',
        value:
          failedOptions > 0
            ? `Failed on ${plural(failedOptions, 'option')}`
            : drift.allergens.solvedWith === null
              ? 'After fitting'
              : 'Before and after fitting',
      },
    ],
  };
};

/** What a generate request answered, as the state it puts the page in (6; O346 item 10). */
export type GenerateOutcome =
  | { kind: 'gate'; line: string }
  | { kind: 'failed' }
  | { kind: 'nogoal' }
  | { kind: 'refused'; line: string; retry: boolean };

const MISSING: Readonly<Record<string, string>> = {
  heightCm: 'height',
  activityLevel: 'activity level',
};

/** The missing profile fields the server names in its detail; none when the detail is not its JSON. */
const missingOf = (detail: string | undefined): string[] => {
  try {
    return (JSON.parse(detail ?? '{}') as { missing?: string[] }).missing ?? [];
  } catch (e) {
    // A detail that is not the server's JSON still gets the general line below, never a crash in render.
    if (e instanceof SyntaxError) return [];
    throw e;
  }
};

/** A request the browser could not send or finish (fetch rejects with a TypeError), or one past its time limit. */
export const isNetworkError = (error: unknown): boolean =>
  error instanceof TypeError || isTimeout(error);

export const generateOutcome = (error: unknown): GenerateOutcome => {
  if (!(error instanceof ApiError))
    return {
      kind: 'refused',
      // Only a failed request reads as a dropped connection; anything else is our fault, and the hook logs it.
      line: isNetworkError(error)
        ? // The server may have made the draft before the answer was lost, so no "nothing was changed" here.
          'The connection dropped before the draft arrived. Try again.'
        : 'Something went wrong on this screen before the draft arrived. Nothing was changed.',
      retry: true,
    };
  if (hasFirstTryArrived(error))
    return {
      kind: 'refused',
      line: `${lostSaveCause(error)} ${DRAFT_MAY_BE_READY}`,
      retry: true,
    };
  switch (error.code) {
    case 'BLOCKED_REQUIRES_OVERRIDE':
      return { kind: 'gate', line: reasonLine('A plan is not built', error.detail) };
    case 'SOLVER_FAILED':
      return { kind: 'failed' };
    case 'NO_ACTIVE_GOAL':
      return { kind: 'nogoal' };
    case 'CLIENT_PROFILE_INCOMPLETE': {
      const missing = missingOf(error.detail);
      const words = missing.map((m) => MISSING[m] ?? m);
      return {
        kind: 'refused',
        line:
          words.length === 0
            ? "The client's profile is missing details. Add them first."
            : `The client's ${andList(words)} ${words.length === 1 ? 'is' : 'are'} missing. Add ${words.length === 1 ? 'it' : 'them'} to the client's profile first.`,
        retry: false,
      };
    }
    default:
      return error.status >= 500
        ? { kind: 'refused', line: "The server didn't make the draft. Try again.", retry: true }
        : { kind: 'refused', line: `${error.title}.`, retry: error.code !== 'QUOTA_EXCEEDED' };
  }
};

type Read<T> = { data: T | undefined; isError: boolean; error?: unknown; isFetching?: boolean };

/** Why a read failed, for the error note's line (6, Error) and the log. */
export type ReadFailure =
  'offline' | 'missing' | 'denied' | 'server' | 'mismatch' | 'bug' | 'again';

export const failureOf = (error: unknown): ReadFailure =>
  error instanceof ApiError
    ? error.status === 404
      ? 'missing'
      : error.status === 401 || error.status === 403
        ? 'denied'
        : 'server'
    : isNetworkError(error)
      ? 'offline'
      : 'bug';

export const READ_FAILURE_LINE: Readonly<Record<ReadFailure, string>> = {
  offline: 'The connection dropped before the plan arrived. Nothing was changed.',
  missing: 'This plan or client is no longer here. Go back to the client.',
  denied: "You can't open this client's plan. Ask the studio owner for access.",
  server: 'The server could not send the plan. Nothing was changed. Try again in a moment.',
  mismatch: "The plan and its checks didn't match. Nothing was changed. Try again.",
  bug: 'Something went wrong on this screen. Nothing was changed. Try again.',
  again: "The plan and its checks couldn't be read again. Saved changes are kept. Try again.",
};

/** Whether the drift answers for exactly this version and every option its items hold. */
export const driftCovers = (p: PlanWithItems, d: PlanDrift): boolean =>
  d.planId === p.plan.id &&
  p.items.every((i) => d.options.some((o) => o.mealIndex === i.mealIndex && o.option === i.day));

export type PlanDeckState =
  | { kind: 'loading' }
  | { kind: 'error'; failure: ReadFailure; cause: unknown }
  | { kind: 'none' }
  | { kind: 'generating' }
  | { kind: 'plan'; plan: PlanWithItems; drift: PlanDrift; diff: PlanDiff | null }
  | GenerateOutcome;

/**
 * A generate holds the generating look until the server answered and the client, the plan and its drift have all
 * been read again (the draft can be an empty one filled in place, whose old reads are still cached).
 */
export const generateHolds = (g: {
  pending: boolean;
  succeeded: boolean;
  refetching: boolean;
}): boolean => g.pending || (g.succeeded && g.refetching);

/** Which of the screen's states shows (6): reads first, then a plan, then what a generate request answered. */
export const planDeckState = (s: {
  detail: Read<ClientDetail>;
  planId: string | null;
  plan: Read<PlanWithItems>;
  drift: Read<PlanDrift>;
  /** Read for a draft only: its changes from the live version, marked in the rows. */
  diff: Read<PlanDiff>;
  generating: boolean;
  generateError: unknown;
}): PlanDeckState => {
  const fail = (q: Read<unknown>) => {
    const failure = failureOf(q.error);
    const gone = failure === 'missing' || failure === 'denied';
    return {
      kind: 'error' as const,
      failure:
        s.planId === null || s.plan.data === undefined || gone ? failure : ('again' as const),
      cause: q.error,
    };
  };
  if (s.detail.isError) return fail(s.detail);
  if (s.detail.data === undefined) return { kind: 'loading' };
  // A generate is out or its new draft is still being read: never a stale plan or "No plan" in between.
  if (s.generating) return { kind: 'generating' };
  if (s.planId !== null) {
    if (s.plan.isError) return fail(s.plan);
    if (s.drift.isError) return fail(s.drift);
    if (s.plan.data === undefined || s.drift.data === undefined) return { kind: 'loading' };
    // An empty draft (O17) is filled in place by the next generate: it reads as no plan yet.
    if (s.plan.data.items.length > 0) {
      if (s.plan.data.plan.status === 'DRAFT') {
        // A draft shows with its change marks or not at all, so they never pop in under the coach.
        if (s.diff.isError) return fail(s.diff);
        if (s.diff.data === undefined) return { kind: 'loading' };
        if (s.diff.data.planId !== s.plan.data.plan.id)
          return s.diff.isFetching === true
            ? { kind: 'loading' }
            : {
                kind: 'error',
                failure: 'mismatch',
                cause: new Error(
                  `diff ${s.diff.data.planId} is not for plan ${s.plan.data.plan.id}`,
                ),
              };
      }
      if (driftCovers(s.plan.data, s.drift.data))
        return {
          kind: 'plan',
          plan: s.plan.data,
          drift: s.drift.data,
          diff: s.plan.data.plan.status === 'DRAFT' ? (s.diff.data ?? null) : null,
        };
      // The two reads disagree: wait while either refreshes, else say so (never a crash in render).
      if (s.plan.isFetching === true || s.drift.isFetching === true) return { kind: 'loading' };
      return {
        kind: 'error',
        failure: 'mismatch',
        cause: new Error(`drift ${s.drift.data.planId} does not cover plan ${s.plan.data.plan.id}`),
      };
    }
  }
  if (s.detail.data.goal === null) return { kind: 'nogoal' };
  return s.generateError === null ? { kind: 'none' } : generateOutcome(s.generateError);
};

/** The PDF's file name: the client's first name, letters only, capitalised (the shipped editor's). */
export const pdfName = (clientName: string): string => {
  const first = clientName.trim().split(/\s+/)[0] ?? '';
  const safe = first.replace(/[^\w-]+/g, '').slice(0, 40);
  return `${safe.length > 0 ? safe.charAt(0).toUpperCase() + safe.slice(1) : 'Client'}-Diet-Plan.pdf`;
};

/** Escape goes back only when nothing else owns it: no open dialog and no field being typed in (8.2). */
export const escapeGoesBack = (target: EventTarget | null, dialogOpen: boolean): boolean => {
  const tag = (target as { tagName?: unknown } | null)?.tagName;
  return !dialogOpen && !(typeof tag === 'string' && ['INPUT', 'TEXTAREA', 'SELECT'].includes(tag));
};
