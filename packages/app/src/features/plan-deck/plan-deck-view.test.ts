import { describe, expect, it } from 'vitest';
import { ApiError } from '@gymos/contracts';
import type {
  ClientDetail,
  PlanDiff,
  PlanDrift,
  PlanItem,
  PlanOptionDrift,
  PlanWithItems,
  PortionUnit,
  Restriction,
} from '@gymos/contracts';
import { answeredFood } from './plan-deck-drawn';
import {
  escapeGoesBack,
  generateOutcome,
  pdfName,
  planDeckState,
  planDeckView,
  READ_FAILURE_LINE,
  refusedRow,
  signedPct,
} from './plan-deck-view';

const restriction = (type: Restriction['type'], code: string): Restriction => ({ type, code });

const detail = (over: Partial<ClientDetail> = {}, restrictions: Restriction[] = []) =>
  ({
    client: { id: 'c1', name: 'Demo client 8' },
    goal: { id: 'g1' },
    dietaryProfile: { id: 'd1', version: 1, restrictions },
    plans: [],
    ...over,
  }) as unknown as ClientDetail;

const G = { name: 'g', grams: 1, step: 10, max: null, maxGrams: null };
const item = (
  id: string,
  mealIndex: number,
  option: number,
  foodName: string,
  grams: number,
  kcal: number,
  position = 0,
): PlanItem => ({
  id,
  day: option,
  mealIndex,
  mealSlot: mealIndex === 2 ? 'snack' : mealIndex === 0 ? 'breakfast' : 'lunch',
  mealName: 'x',
  foodName,
  foodId: `f-${foodName}`,
  portionGrams: grams,
  unit: G,
  amount: grams,
  macros: { kcal, proteinG: 1, fatG: 1, carbsG: 1 },
  macrosSource: 'food_db',
  prepNotes: null,
  position,
});

const plan = (
  status: PlanWithItems['plan']['status'],
  over: Partial<PlanWithItems['plan']> = {},
): PlanWithItems => ({
  plan: {
    id: 'p3',
    clientId: 'c1',
    generationId: 'g3',
    version: 3,
    title: null,
    status,
    targets: { kcal: 1890, proteinG: 150, carbsG: 160, fatG: 72, fiberG: 28 },
    publishedAt: status === 'DRAFT' ? null : '2026-08-06T09:00:00+05:00',
    createdAt: '2026-08-05T09:00:00+05:00',
    mealCount: 4,
    checkIn: null,
    startedFrom: null,
    ...over,
  },
  items: [
    item('i2', 0, 1, 'paratha', 80, 260, 1),
    item('i1', 0, 1, 'eggs', 100, 144, 0),
    item('i3', 0, 2, 'oats', 50, 190),
    item('i4', 1, 1, 'chicken breast', 180, 297),
    item('i5', 2, 1, 'peanut butter', 16, 94),
  ],
  meals: [
    { mealIndex: 0, mealSlot: 'breakfast', share: 0.25, aboutKcal: 473 },
    { mealIndex: 1, mealSlot: 'lunch', share: 0.35, aboutKcal: 662 },
    { mealIndex: 2, mealSlot: 'snack', share: 0.12, aboutKcal: 227 },
  ],
});

const opt = (
  mealIndex: number,
  option: number,
  kcal: number,
  offPct: number | null,
  inRange: boolean,
): PlanOptionDrift => ({
  mealIndex,
  mealSlot: 'breakfast',
  option,
  aboutKcal: 473,
  kcal,
  proteinG: 0,
  fatG: 0,
  carbsG: 0,
  fiberG: 0,
  empty: false,
  offPct,
  inRange,
});

const drift = (conflicts: PlanDrift['allergens']['conflicts'] = []): PlanDrift => ({
  planId: 'p3',
  kcalTolerancePct: 5,
  macroTolerancePct: 5,
  options: [
    opt(0, 1, 1404, 0, true),
    opt(0, 2, 1190, 7, false),
    opt(1, 1, 683, -12, false),
    opt(2, 1, 94, 0, true),
  ],
  optionsInRange: 2,
  allergens: { solvedWith: [], checkedAgainst: conflicts.map((c) => c.allergen), conflicts },
  ruleConflicts: [],
});

const view = (p: PlanWithItems, d = drift(), r: Restriction[] = [], diff: PlanDiff | null = null) =>
  planDeckView({ detail: detail({}, r), plan: p, drift: d, diff });

describe('signedPct (14.3: a true minus, "+" for over)', () => {
  it('signs and rounds', () => {
    expect(signedPct(7)).toBe('+7%');
    expect(signedPct(-12)).toBe('−12%');
    expect(signedPct(0)).toBe('0%');
  });
});

describe('planDeckView head (5.3, v5 17.3)', () => {
  it('live: Version n and the Live chip only, no line; the PDF moves to More', () => {
    const v = view(plan('PUBLISHED'));
    expect(v.heading).toBe('Version 3');
    expect(v.chip).toEqual({ label: 'Live', tone: 'live' });
    expect(v.version).toBeNull();
    expect(v).not.toHaveProperty('caption');
    expect(v.line).toBeNull();
    expect(v.light).toBe('clear');
    expect(v.kcal).toBe('1,890');
  });
  it('a named plan heads with its name and keeps "version n" beside the chip', () => {
    const v = view(plan('PUBLISHED', { title: 'Ramadan plan' }));
    expect(v.heading).toBe('Ramadan plan');
    expect(v.version).toBe('version 3');
  });
  it('a draft from a check-in: hollow Draft chip, the draft line, no PDF', () => {
    const v = view(
      plan('DRAFT', { checkIn: { id: 'ci', scheduledFor: '2026-07-30' }, publishedAt: null }),
    );
    expect(v.chip).toEqual({ label: 'Draft', tone: 'draft' });
    expect(v.line).toEqual({
      text: 'The client cannot see this version until you publish.',
      warn: false,
    });
    expect(v.light).toBe('draft');
  });
  it("a draft whose calories differ from the live plan's names the live number (O831, O832)", () => {
    const summary = { id: 'p2', version: 2, title: null, status: 'PUBLISHED', publishedAt: null };
    const client = (kcal: number) =>
      detail({
        plans: [{ ...summary, targets: { ...plan('PUBLISHED').plan.targets, kcal } }],
      } as Partial<ClientDetail>);
    const diff: PlanDiff = { planId: 'p3', live: { id: 'p2', version: 2 }, entries: [] };
    const line = (p: PlanWithItems, kcal: number, d: PlanDiff | null = diff) =>
      planDeckView({ detail: client(kcal), plan: p, drift: drift(), diff: d }).liveEnergy;
    const draft = plan('DRAFT', { publishedAt: null });
    expect(line(draft, 2544)).toBe('Live plan, version 2: 2,544 kcal a day');
    expect(line(draft, 1890)).toBeNull();
    expect(line(draft, 2544, null)).toBeNull();
    const checkIn = { id: 'ci', scheduledFor: '2026-07-30' };
    expect(line(plan('DRAFT', { checkIn, publishedAt: null }), 2544)).toBeNull();
  });
  it('a draft started from the live version names it (17.3); a draft with no live version does not', () => {
    const draft = plan('DRAFT', { publishedAt: null });
    const live = (v: PlanDiff['live']): PlanDiff => ({ planId: 'p3', live: v, entries: [] });
    expect(view(draft, drift(), [], live({ id: 'p2', version: 2 })).line).toEqual({
      text: 'Started from version 2. The client cannot see this version until you publish.',
      warn: false,
    });
    expect(view(draft, drift(), [], live(null)).line?.text).toBe(
      'The client cannot see this version until you publish.',
    );
  });
  it('needs review: the flag chip and the warn line naming the allergens in conflict', () => {
    const v = view(
      plan('NEEDS_REVIEW'),
      drift([
        {
          itemId: 'i5',
          foodId: 'f-peanut butter',
          foodName: 'peanut butter',
          day: 1,
          mealIndex: 2,
          allergen: 'peanut',
        },
      ]),
      [restriction('ALLERGY_SEVERE', 'allergen:peanut')],
    );
    expect(v.chip).toEqual({ label: 'Needs review', tone: 'flag' });
    expect(v.light).toBe('flag');
    expect(v.line).toEqual({
      text: 'The dietary profile changed: peanut was added as a severe allergy. The plan is blocked until you review it.',
      warn: true,
    });
  });
  it('the macro key is the targets as sent; the bar names the energy shares from core', () => {
    const v = view(plan('PUBLISHED'));
    expect(v.macros.map((m) => m.grams)).toEqual([150, 160, 72]);
    expect(v.fibreG).toBe(28);
    expect(v.barName).toBe(
      "Share of the day's energy: protein 32 percent, carbohydrate 34 percent, fat 34 percent",
    );
  });
});

describe('planDeckView meals and options (5.4, 5.5, v5 17.6)', () => {
  it('meals follow the pattern; the title is the name alone (O417)', () => {
    const v = view(plan('PUBLISHED'));
    expect(v.meals.map((m) => m.name)).toEqual(['Breakfast', 'Lunch', 'Snack']);
    expect(v.meals[0]).not.toHaveProperty('about');
  });
  it('letters run A to G for a plan with seven options (B19)', () => {
    const p = plan('PUBLISHED');
    const seven = [1, 2, 3, 4, 5, 6, 7];
    const items = seven.map((n) => item(`s${n}`, 0, n, 'eggs', 100, 144, 0));
    const options = seven.map((n) => opt(0, n, 473, 0, true));
    const [breakfast] = view({ ...p, items }, { ...drift(), options }).meals;
    expect(breakfast?.options.map((o) => o.letter)).toEqual(['A', 'B', 'C', 'D', 'E', 'F', 'G']);
  });
  it('a draft offers a new option up to three, never a fourth', () => {
    const added = (count: number) => {
      const p = plan('DRAFT');
      const nos = Array.from({ length: count }, (_, i) => i + 1);
      const items = nos.map((n) => item(`s${n}`, 0, n, 'eggs', 100, 144, 0));
      const options = nos.map((n) => opt(0, n, 473, 0, true));
      return view({ ...p, items }, { ...drift(), options }).meals[0]?.add?.letter ?? null;
    };
    expect([1, 2, 3, 7].map(added)).toEqual(['B', 'C', null, null]);
  });
  it('options are lettered, their foods in position order, energy against its target and mark from the drift', () => {
    const [breakfast, lunch] = view(plan('PUBLISHED')).meals;
    const [a, b] = breakfast?.options ?? [];
    expect(a?.letter).toBe('A');
    // Direction A (O401): one food per line, the amount in its own column.
    expect(a?.foods).toEqual([
      { key: 'i1', amount: '100\u00a0g', name: 'Eggs', change: null },
      { key: 'i2', amount: '80\u00a0g', name: 'Paratha', change: null },
    ]);
    expect(a?.removed).toEqual([]);
    expect(a?.kcal).toBe('1,404');
    // O417: "612 of about 640 kcal", the target from the drift's `aboutKcal`.
    expect(a?.target).toBe('473');
    expect(a?.mark).toEqual({ tone: 'in', text: 'in range' });
    expect(a?.label).toBe(
      'Breakfast, option A: 100\u00a0g eggs, 80\u00a0g paratha. 1,404 of about 473 kilocalories, in range',
    );
    expect(b?.mark).toEqual({ tone: 'off', text: '+7%' });
    expect(lunch?.options[0]?.mark).toEqual({ tone: 'off', text: '−12%' });
  });
  it('each option names its segment and carries its problem to it, so a hidden one is never missed (17.6)', () => {
    const [breakfast] = view(plan('PUBLISHED')).meals;
    const [a, b] = breakfast?.options ?? [];
    expect(a?.seg).toEqual({ name: 'Option A, in range', alert: null });
    expect(b?.seg).toEqual({ name: 'Option B, out of range', alert: 'over' });
  });
  it('without a target the figure stands alone: "612 kcal"', () => {
    const d = drift();
    const v = view(plan('PUBLISHED'), {
      ...d,
      options: d.options.map((o) => ({ ...o, aboutKcal: null })),
    });
    const a = v.meals[0]?.options[0];
    expect(a?.target).toBeNull();
    expect(a?.label).toBe(
      'Breakfast, option A: 100\u00a0g eggs, 80\u00a0g paratha. 1,404 kilocalories, in range',
    );
  });
  it('an option with an allergen of the client says so in the row and its sheet', () => {
    const v = view(
      plan('NEEDS_REVIEW'),
      drift([
        {
          itemId: 'i5',
          foodId: 'f-peanut butter',
          foodName: 'peanut butter',
          day: 1,
          mealIndex: 2,
          allergen: 'peanut',
        },
      ]),
      [restriction('ALLERGY_SEVERE', 'allergen:peanut')],
    );
    const snack = v.meals[2]?.options[0];
    expect(snack?.mark).toEqual({ tone: 'allergy', text: 'allergy' });
    expect(snack?.sub).toBe('Contains peanut. Replace it before you publish.');
    expect(snack?.label.endsWith('contains an allergen')).toBe(true);
    expect(snack?.seg).toEqual({ name: 'Option A, contains an allergen', alert: 'flag' });
    expect(snack?.sheet.rows[0]?.allergen).toBe(
      'Contains peanut, a severe allergy for this client.',
    );
  });
  it('an option with a food that breaks a rule says so in the row and its sheet, an allergen first (O501)', () => {
    const item = {
      itemId: 'i5',
      foodId: 'f-peanut butter',
      foodName: 'peanut butter',
      day: 1,
      mealIndex: 2,
    };
    const ruleConflicts = [{ ...item, rule: 'vegan' as const }];
    const checked = (v: ReturnType<typeof view>) =>
      v.keptOut.find((r) => r.label === 'Checked')?.value;
    const v = view(plan('DRAFT'), { ...drift(), ruleConflicts });
    const snack = v.meals[2]?.options[0];
    expect(snack?.mark).toEqual({ tone: 'allergy', text: 'food rule' });
    expect(snack?.sub).toBe("Peanut butter isn't marked as vegan. Replace it before you publish.");
    expect(snack?.label.endsWith('breaks a food rule')).toBe(true);
    expect(snack?.seg).toEqual({ name: 'Option A, breaks a food rule', alert: 'flag' });
    expect(snack?.sheet.rows[0]?.allergen).toBe("Peanut butter isn't marked as vegan.");
    expect(v.meals[0]?.options[0]?.mark?.text).toBe('in range');
    expect(checked(v)).toBe('Failed on 1 option');
    const both = view(plan('DRAFT'), {
      ...drift([{ ...item, allergen: 'peanut' }]),
      ruleConflicts,
    });
    expect(both.meals[2]?.options[0]).toMatchObject({
      mark: { text: 'allergy' },
      sub: 'Contains peanut. Replace it before you publish.',
    });
    expect(checked(both)).toBe('Failed on 1 option');
  });
  it('a plan without a pattern takes its meals from its items', () => {
    const v = view({ ...plan('PUBLISHED'), meals: [] });
    expect(v.meals.map((m) => m.name)).toEqual(['Breakfast', 'Lunch', 'Snack']);
  });
  it('an option the drift does not know is a broken read, not a blank row', () => {
    const d = drift();
    expect(() => view(plan('PUBLISHED'), { ...d, options: d.options.slice(1) })).toThrow(
      /no drift for meal 0 option 1/,
    );
  });
});

describe('change marks in the rows (5.5, shared 9.55; direction A, O401)', () => {
  const diffOf = (
    entries: PlanDiff['entries'],
    live: PlanDiff['live'] = { id: 'p2', version: 2 },
  ): PlanDiff => ({ planId: 'p3', live, entries });
  const entry = (over: Partial<PlanDiff['entries'][number]>): PlanDiff['entries'][number] => ({
    mealIndex: 0,
    option: 1,
    slot: 'breakfast',
    foodId: 'f-eggs',
    foodName: 'eggs',
    kind: 'portion',
    kcalDelta: 0,
    ...over,
  });
  const changes = diffOf([
    entry({
      kind: 'portion',
      foodId: 'f-eggs',
      fromGrams: 120,
      fromAmount: 120,
      unit: G,
      toGrams: 100,
    }),
    entry({ kind: 'added', foodId: 'f-paratha', foodName: 'paratha', toGrams: 80 }),
    entry({
      kind: 'removed',
      foodId: 'f-toast',
      foodName: 'toast',
      fromGrams: 40,
      fromAmount: 40,
      unit: G,
    }),
    entry({
      kind: 'removed',
      mealIndex: 1,
      slot: 'lunch',
      foodId: 'f-rice',
      foodName: 'rice',
      fromGrams: 150,
      fromAmount: 150,
      unit: G,
    }),
  ]);
  it('a draft marks each changed food in place: "was", "new", and the removed food struck', () => {
    const v = view(plan('DRAFT', { publishedAt: null }), drift(), [], changes);
    const a = v.meals[0]?.options[0];
    expect(a?.foods).toEqual([
      { key: 'i1', amount: '100\u00a0g', name: 'Eggs', change: { kind: 'was', was: '120\u00a0g' } },
      { key: 'i2', amount: '80\u00a0g', name: 'Paratha', change: { kind: 'new' } },
    ]);
    expect(a?.removed).toEqual([{ key: 'f-toast', amount: '40\u00a0g', name: 'Toast' }]);
    expect(a?.label).toBe(
      'Breakfast, option A: 100\u00a0g eggs, 80\u00a0g paratha. 1,404 of about 473 kilocalories, in range. 3 changes from version 2',
    );
    expect(v.meals[0]?.options[1]?.foods[0]?.change).toBeNull();
    expect(v.meals[1]?.options[0]?.removed).toEqual([
      { key: 'f-rice', amount: '150\u00a0g', name: 'Rice' },
    ]);
  });
  it('the amount before a change, and a removed food, read in the unit too (O490)', () => {
    const unit: PortionUnit = { name: 'slice', grams: 40, step: 0.5, max: null, maxGrams: null };
    const inSlices = diffOf([
      entry({ kind: 'portion', fromGrams: 60, toGrams: 100, unit, fromAmount: 1.5, toAmount: 2.5 }),
      entry({ kind: 'removed', foodId: 'f-toast', foodName: 'bread', unit, fromAmount: 2 }),
    ]);
    const a = view(plan('DRAFT', { publishedAt: null }), drift(), [], inSlices).meals[0]
      ?.options[0];
    expect(a?.foods[0]?.change).toEqual({ kind: 'was', was: '1½\u00a0slices' });
    expect(a?.removed).toEqual([{ key: 'f-toast', amount: '2\u00a0slices', name: 'Bread' }]);
  });
  it('a live plan, and a draft with no live version, show no marks', () => {
    expect(view(plan('PUBLISHED'), drift(), [], changes).meals[0]?.options[0]?.removed).toEqual([]);
    const first = view(plan('DRAFT', { publishedAt: null }), drift(), [], diffOf([], null));
    expect(first.meals[0]?.options[0]?.foods.every((f) => f.change === null)).toBe(true);
  });
});

describe('change marks match on the slot and the food (server key mealIndex:slot:day:foodId)', () => {
  const entry = (over: Partial<PlanDiff['entries'][number]>): PlanDiff['entries'][number] => ({
    mealIndex: 0,
    option: 1,
    slot: 'breakfast',
    foodId: 'f-eggs',
    foodName: 'eggs',
    kind: 'portion',
    fromGrams: 120,
    fromAmount: 120,
    unit: G,
    toGrams: 100,
    kcalDelta: 0,
    ...over,
  });
  const diffOf = (entries: PlanDiff['entries']): PlanDiff => ({
    planId: 'p3',
    live: { id: 'p2', version: 2 },
    entries,
  });
  const draft = (d: PlanDiff, p = plan('DRAFT', { publishedAt: null })) => view(p, drift(), [], d);

  it('an entry for the same food in another slot marks nothing', () => {
    const v = draft(diffOf([entry({ slot: 'lunch' })]));
    expect(v.meals[0]?.options[0]?.foods.every((f) => f.change === null)).toBe(true);
  });
  it('a food of a removed snack is not struck through in the meal that took its place (O811)', () => {
    const v = draft(
      diffOf([entry({ mealIndex: 1, slot: 'snack', kind: 'removed', foodName: 'dates' })]),
    );
    expect(v.meals[1]?.options[0]).toMatchObject({ removed: [], changes: null });
  });
  it('two items with the same food in one option are not marked: the one entry cannot say which', () => {
    const p = plan('DRAFT', { publishedAt: null });
    const twin = {
      ...p,
      items: [item('t1', 0, 1, 'eggs', 100, 144, 0), item('t2', 0, 1, 'eggs', 60, 86, 1)],
    };
    const v = draft(diffOf([entry({})]), twin);
    expect(v.meals[0]?.options[0]?.foods.map((f) => f.change)).toEqual([null, null]);
  });
});

describe('calories in range, a macro off (owner O404, 2b): no percentage', () => {
  const macro: PlanDrift = {
    ...drift(),
    options: [
      opt(0, 1, 1404, 3, false),
      opt(0, 2, 1190, 0, false),
      opt(1, 1, 683, -12, false),
      opt(2, 1, 94, 0, true),
    ],
  };
  it('the mark, the label and the sheet total name the macros, never "+3%" or "0%"', () => {
    const v = view(plan('PUBLISHED'), macro);
    const a = v.meals[0]?.options[0];
    expect(a?.mark).toEqual({ tone: 'off', text: 'macros off' });
    expect(a?.label).toContain(
      '1,404 of about 473 kilocalories, calories in range, macros out of range',
    );
    expect(a?.sheet.total).toEqual({ tone: 'off', text: 'Macros out of range', kcal: 1404 });
    expect(v.meals[0]?.options[1]?.mark).toEqual({ tone: 'off', text: 'macros off' });
  });
  it('calories outside the tolerance still show their signed percentage', () => {
    expect(view(plan('PUBLISHED'), macro).meals[1]?.options[0]?.mark).toEqual({
      tone: 'off',
      text: '−12%',
    });
  });
});

describe('an option with no range check (ADR-0001: no invented figure)', () => {
  const unchecked: PlanDrift = {
    ...drift(),
    options: [
      opt(0, 1, 1404, null, false),
      opt(0, 2, 1190, 7, false),
      opt(1, 1, 683, -12, false),
      opt(2, 1, 94, 0, true),
    ],
  };
  it('reads "not checked", never "out of range", with no mark and no Over or Under', () => {
    const o = view(plan('PUBLISHED'), unchecked).meals[0]?.options[0];
    expect(o?.mark).toBeNull();
    expect(o?.label).toContain('1,404 of about 473 kilocalories, not checked against its range');
    expect(o?.seg).toEqual({ name: 'Option A, not checked against its range', alert: null });
    expect(o?.label).not.toContain('out of range');
    expect(o?.sheet.total).toEqual({ tone: 'none', text: 'Not checked', kcal: 1404 });
  });
});

describe('the changes read aloud (design 9.1)', () => {
  it('lists every change in words, for aria-describedby; null when there are none', () => {
    const d: PlanDiff = {
      planId: 'p3',
      live: { id: 'p2', version: 2 },
      entries: [
        {
          mealIndex: 0,
          option: 1,
          slot: 'breakfast',
          foodId: 'f-eggs',
          foodName: 'eggs',
          kind: 'portion',
          fromGrams: 120,
          fromAmount: 120,
          unit: G,
          toGrams: 100,
          kcalDelta: 0,
        },
        {
          mealIndex: 0,
          option: 1,
          slot: 'breakfast',
          foodId: 'f-paratha',
          foodName: 'paratha',
          kind: 'added',
          toGrams: 80,
          kcalDelta: 0,
        },
        {
          mealIndex: 0,
          option: 1,
          slot: 'breakfast',
          foodId: 'f-toast',
          foodName: 'toast',
          kind: 'removed',
          fromGrams: 40,
          fromAmount: 40,
          unit: G,
          kcalDelta: 0,
        },
      ],
    };
    const v = view(plan('DRAFT', { publishedAt: null }), drift(), [], d);
    expect(v.meals[0]?.options[0]?.changes).toBe(
      'Eggs, was 120\u00a0g. Paratha, new. Toast, removed.',
    );
    expect(v.meals[0]?.options[1]?.changes).toBeNull();
  });
});

describe('the option sheet (5.8)', () => {
  it('live: the meal target hint says a live plan cannot be edited; rows show the amount as text', () => {
    const s = view(plan('PUBLISHED')).meals[0]?.options[1]?.sheet;
    expect(s?.title).toBe('Breakfast, option B');
    expect(s?.hint).toBe(
      'This meal should come to about 473\u00a0kcal, give or take 5%. A live plan cannot be edited. To change it, use Edit in the classic editor in the More menu.',
    );
    expect(s?.rows).toEqual([
      { id: 'i3', name: 'Oats', kcal: 190, amount: 50, unit: G, allergen: null },
    ]);
    expect(s?.total).toEqual({ tone: 'off', text: 'Over by 7%', kcal: 1190, fitTo: '473' });
    expect(s?.edit).toBeNull();
  });
  it('a food with a household unit reads in it, on the card, in its label and in the sheet', () => {
    const p = plan('DRAFT');
    const cup = { name: 'cup', grams: 80, step: 0.25, max: 2, maxGrams: 160 };
    const items = p.items.map((i) => (i.id === 'i3' ? { ...i, unit: cup, amount: 1.5 } : i));
    const o = view({ ...p, items }).meals[0]?.options[1];
    expect(o?.foods[0]).toMatchObject({ amount: '1½\u00a0cups', name: 'Oats' });
    expect(o?.label).toContain('1½\u00a0cups oats');
    expect(o?.sheet.rows[0]).toMatchObject({ amount: 1.5, unit: cup });
  });
  it('a draft keeps only the target sentence; under is "Under by"', () => {
    const s = view(plan('DRAFT')).meals[1]?.options[0]?.sheet;
    expect(s?.hint).toBe('This meal should come to about 662\u00a0kcal, give or take 5%.');
    expect(s?.total).toEqual({ tone: 'off', text: 'Under by 12%', kcal: 683, fitTo: '662' });
    expect(view(plan('DRAFT')).meals[0]?.add?.sheet.hint).toContain('about 473\u00a0kcal, give');
  });
});

describe('Versions and their dates (5.6, v5 17.5)', () => {
  const NOW = new Date('2026-09-10T12:00:00+05:00');
  const summary = (
    version: number,
    status: PlanWithItems['plan']['status'],
    publishedAt: string | null,
  ) => ({
    id: `p${version}`,
    version,
    title: null,
    status,
    targets: plan('PUBLISHED').plan.targets,
    publishedAt,
  });
  const versions = (
    p: PlanWithItems,
    plans: ReturnType<typeof summary>[],
    diff: PlanDiff | null = null,
  ) =>
    planDeckView({ detail: detail({ plans }), plan: p, drift: drift(), diff, now: NOW }).versions;

  it('the live row opens with "Since" its date, the replaced ones with their span, newest first', () => {
    expect(
      versions(plan('PUBLISHED'), [
        summary(1, 'SUPERSEDED', '2026-06-01T09:00:00+05:00'),
        summary(3, 'PUBLISHED', '2026-08-06T09:00:00+05:00'),
        summary(2, 'SUPERSEDED', '2026-07-02T09:00:00+05:00'),
      ]),
    ).toEqual([
      {
        key: 'p3',
        name: 'Version 3',
        chip: { label: 'Live', tone: 'live' },
        line: 'Since 6\u00a0Aug · 5 weeks',
        draft: false,
      },
      {
        key: 'p2',
        name: 'Version 2',
        chip: null,
        line: '2\u00a0Jul to 6\u00a0Aug · 5 weeks',
        draft: false,
      },
      {
        key: 'p1',
        name: 'Version 1',
        chip: null,
        line: '1\u00a0Jun to 2\u00a0Jul · 4 weeks',
        draft: false,
      },
    ]);
  });
  it('a row goes on with how its version went, once that is read (5.11.1)', () => {
    const rows = planDeckView({
      detail: detail({
        plans: [
          summary(3, 'PUBLISHED', '2026-08-06T09:00:00+05:00'),
          summary(2, 'SUPERSEDED', '2026-07-02T09:00:00+05:00'),
        ],
      }),
      plan: plan('PUBLISHED'),
      drift: drift(),
      now: NOW,
      went: new Map([
        [
          'p2',
          {
            from: '2026-07-02',
            to: '2026-08-06',
            words: 'losing about 0.3 kg a week, planned 0.50 · adherence 4.0 of 5',
          },
        ],
      ]),
    }).versions;
    expect(rows?.map((r) => r.line)).toEqual([
      'Since 6\u00a0Aug · 5 weeks',
      '2\u00a0Jul to 6\u00a0Aug · 5 weeks · losing about 0.3 kg a week, planned 0.50 · adherence 4.0 of 5',
    ]);
    expect(rows?.map((r) => r.hint)).toEqual([
      undefined,
      '2\u00a0Jul to 6\u00a0Aug, 5 weeks at 1,890\u00a0kcal a day.',
    ]);
  });
  it('the live version opens on its dates to today (5.11)', () => {
    const [live] =
      planDeckView({
        detail: detail({ plans: [summary(3, 'PUBLISHED', '2026-08-06T09:00:00+05:00')] }),
        plan: plan('PUBLISHED'),
        drift: drift(),
        now: NOW,
        went: new Map([
          ['p3', { from: '2026-08-07', to: null, words: 'not enough weigh-ins yet' }],
        ]),
      }).versions ?? [];
    expect(live?.hint).toBe('7\u00a0Aug to today, 4 weeks at 1,890\u00a0kcal a day.');
  });
  it("a row's dates are the result's own, in the gym's days", () => {
    const rows = planDeckView({
      detail: detail({
        plans: [
          summary(3, 'PUBLISHED', '2026-08-06T09:00:00+05:00'),
          summary(2, 'SUPERSEDED', '2026-07-02T09:00:00+05:00'),
        ],
      }),
      plan: plan('PUBLISHED'),
      drift: drift(),
      now: NOW,
      went: new Map([
        ['p3', { from: '2026-08-07', to: null, words: 'not enough weigh-ins yet' }],
        ['p2', { from: '2026-07-04', to: '2026-08-07', words: 'not enough weigh-ins yet' }],
      ]),
    }).versions;
    expect(rows?.map((r) => r.line)).toEqual([
      'Since 7\u00a0Aug · 4 weeks · not enough weigh-ins yet',
      '4\u00a0Jul to 7\u00a0Aug · 4 weeks · not enough weigh-ins yet',
    ]);
  });
  it('a live version 1 still shows, so its date is never lost; under a week counts days', () => {
    expect(
      versions(plan('PUBLISHED', { version: 1, id: 'p1' }), [
        summary(1, 'PUBLISHED', '2026-09-07T09:00:00+05:00'),
      ]),
    ).toEqual([
      {
        key: 'p1',
        name: 'Version 1',
        chip: { label: 'Live', tone: 'live' },
        line: 'Since 7\u00a0Sep · 3 days',
        draft: false,
      },
    ]);
  });
  it('an open draft comes first and says where it came from; a discarded one is left out', () => {
    const rows = versions(
      plan('DRAFT', {
        id: 'p4',
        version: 4,
        publishedAt: null,
        checkIn: { id: 'ci', scheduledFor: '2026-07-30' },
      }),
      [
        summary(5, 'ARCHIVED', null),
        summary(4, 'DRAFT', null),
        summary(3, 'PUBLISHED', '2026-08-06T09:00:00+05:00'),
      ],
    );
    expect(rows?.map((r) => [r.name, r.chip?.label ?? null, r.line, r.draft])).toEqual([
      ['Version 4', 'Draft', 'From the 30\u00a0Jul check-in, not published yet', true],
      ['Version 3', 'Live', 'Since 6\u00a0Aug · 5 weeks', false],
    ]);
  });
  it('a draft compared with a live version says "From version n" (17.5)', () => {
    const rows = versions(
      plan('DRAFT', { id: 'p4', version: 4, publishedAt: null }),
      [summary(4, 'DRAFT', null), summary(3, 'PUBLISHED', '2026-08-06T09:00:00+05:00')],
      { planId: 'p4', live: { id: 'p3', version: 3 }, entries: [] },
    );
    expect(rows?.[0]?.line).toBe('From version 3, not published yet');
  });
  it('a draft not from a check-in says only that it is not published', () => {
    const rows = versions(plan('DRAFT', { id: 'p4', version: 4, publishedAt: null }), [
      summary(4, 'DRAFT', null),
      summary(3, 'PUBLISHED', '2026-08-06T09:00:00+05:00'),
    ]);
    expect(rows?.[0]?.line).toBe('Not published yet');
  });
  it('needs review keeps its live date under its own chip', () => {
    const rows = versions(plan('NEEDS_REVIEW'), [
      summary(3, 'NEEDS_REVIEW', '2026-08-06T09:00:00+05:00'),
    ]);
    expect(rows?.[0]?.chip).toEqual({ label: 'Needs review', tone: 'flag' });
    expect(rows?.[0]?.line).toBe('Since 6\u00a0Aug · 5 weeks');
  });
  it('nothing published yet: no Versions well', () => {
    expect(
      versions(plan('DRAFT', { version: 1, id: 'p1', publishedAt: null }), [
        summary(1, 'DRAFT', null),
      ]),
    ).toBeNull();
  });
});

describe('the safety line and Kept out (5.2, 5.6)', () => {
  it('without restrictions: no safety line, "None recorded"', () => {
    const v = view(plan('PUBLISHED'));
    expect(v.safety).toBeNull();
    expect(v.keptOut).toEqual([
      { label: 'Allergies', value: 'None recorded' },
      { label: 'Rules', value: 'None recorded' },
      { label: 'Checked', value: 'Before and after fitting' },
    ]);
  });
  it('a severe allergy and a religious rule', () => {
    const v = view(plan('PUBLISHED'), drift(), [
      restriction('ALLERGY_SEVERE', 'allergen:peanut'),
      restriction('RELIGIOUS', 'religious:halal'),
      restriction('PREFERRED', 'chicken'),
    ]);
    expect(v.safety).toBe('Severe allergy: peanut. Kept out of every plan.');
    expect(v.keptOut.slice(0, 2)).toEqual([
      { label: 'Severe allergy', value: 'Peanut' },
      { label: 'Rules', value: 'Halal' },
    ]);
  });
  it('needs review counts the options that failed the check', () => {
    const c = { foodId: 'f', foodName: 'x', allergen: 'peanut' };
    const v = view(
      plan('NEEDS_REVIEW'),
      drift([
        { ...c, itemId: 'a', day: 1, mealIndex: 2 },
        { ...c, itemId: 'b', day: 1, mealIndex: 2 },
        { ...c, itemId: 'c', day: 2, mealIndex: 0 },
      ]),
    );
    expect(v.keptOut[2]).toEqual({ label: 'Checked', value: 'Failed on 2 options' });
  });
  it('a plan without a generation was only checked after fitting', () => {
    const d = drift();
    const v = view(plan('PUBLISHED'), {
      ...d,
      allergens: { ...d.allergens, solvedWith: null },
    });
    expect(v.keptOut[2]).toEqual({ label: 'Checked', value: 'After fitting' });
  });
});

describe('planDeckState (6)', () => {
  const q = <T>(data: T | undefined, isError = false) => ({ data, isError });
  const base = {
    detail: q(detail()),
    planId: null as string | null,
    plan: q<PlanWithItems>(undefined),
    drift: q<PlanDrift>(undefined),
    diff: q<PlanDiff>(undefined),
    generating: false,
    generateError: null as unknown,
  };
  it('loading until the client, then the plan and its drift, are here', () => {
    expect(planDeckState({ ...base, detail: q(undefined) }).kind).toBe('loading');
    expect(planDeckState({ ...base, planId: 'p3' }).kind).toBe('loading');
    expect(planDeckState({ ...base, planId: 'p3', plan: q(plan('DRAFT')) }).kind).toBe('loading');
    expect(
      planDeckState({ ...base, planId: 'p3', plan: q(plan('PUBLISHED')), drift: q(drift()) }).kind,
    ).toBe('plan');
  });
  it('a draft also waits for its changes from the live version, so the marks never pop in', () => {
    const draft = { ...base, planId: 'p3', plan: q(plan('DRAFT')), drift: q(drift()) };
    expect(planDeckState(draft).kind).toBe('loading');
    const diff: PlanDiff = { planId: 'p3', live: null, entries: [] };
    expect(planDeckState({ ...draft, diff: q(diff) })).toMatchObject({ kind: 'plan', diff });
    expect(planDeckState({ ...draft, diff: q<PlanDiff>(undefined, true) }).kind).toBe('error');
    // A diff for another version (cached before a generate) is not this draft's.
    expect(planDeckState({ ...draft, diff: q({ ...diff, planId: 'p2' }) }).kind).toBe('error');
    expect(
      planDeckState({ ...draft, diff: { ...q({ ...diff, planId: 'p2' }), isFetching: true } }).kind,
    ).toBe('loading');
  });
  it('any failed read is the error note', () => {
    expect(planDeckState({ ...base, detail: q(undefined, true) }).kind).toBe('error');
    expect(planDeckState({ ...base, planId: 'p3', drift: q(undefined, true) }).kind).toBe('error');
  });
  it('without a plan: no goal, else no plan, generating, or what generate answered', () => {
    expect(planDeckState({ ...base, detail: q(detail({ goal: null })) }).kind).toBe('nogoal');
    expect(planDeckState(base).kind).toBe('none');
    expect(planDeckState({ ...base, generating: true }).kind).toBe('generating');
    const gate = new ApiError(403, 'BLOCKED_REQUIRES_OVERRIDE', 'Safety gate', 'pregnant');
    expect(planDeckState({ ...base, generateError: gate }).kind).toBe('gate');
  });
  it.each([
    ['UNDER_16', 'a client under 16'],
    ['PREGNANCY', 'a client who is pregnant'],
    ['MEDICAL_RESTRICTION', 'a client with a medical restriction'],
    ['MEDICAL_RESTRICTION, UNDER_16', 'a client under 16 with a medical restriction'],
    [
      'PREGNANCY, UNDER_16, MEDICAL_RESTRICTION',
      'a client under 16 with a medical restriction who is pregnant',
    ],
    ['SOMETHING_NEW', 'this client'],
    [undefined, 'this client'],
  ])('names the real cause when a plan is not built by itself: %s (O509)', (detail, who) => {
    expect(
      generateOutcome(new ApiError(403, 'BLOCKED_REQUIRES_OVERRIDE', 'Safety gate', detail)),
    ).toEqual({
      kind: 'gate',
      line: `A plan is not built by itself for ${who}. Your reason is kept in the audit log.`,
    });
  });
  it('a plan read wins over an old generate answer', () => {
    const failed = new ApiError(422, 'SOLVER_FAILED', 'Plan generation failed');
    expect(
      planDeckState({
        ...base,
        planId: 'p3',
        plan: q(plan('DRAFT')),
        drift: q(drift()),
        diff: q<PlanDiff>({ planId: 'p3', live: null, entries: [] }),
        generateError: failed,
      }).kind,
    ).toBe('plan');
  });
});

describe('generateOutcome (6, O346 item 10)', () => {
  it.each([
    ['ALREADY_SAVED', 409, 'This was already saved'],
    ['IDEMPOTENCY_CONFLICT', 422, 'This key was already used for another request'],
    ['IDEMPOTENCY_CONFLICT', 409, 'Same key, different request body'],
  ])('%s (%i): a draft may be ready, never the title of the server', (code, status, title) => {
    expect(generateOutcome(new ApiError(status, code, title))).toEqual({
      kind: 'refused',
      line: 'Something went wrong on the server. A new draft may be ready. Look at the plan before you try again.',
      retry: true,
    });
  });
  it('a server fault says what did not happen, never the title of the server', () => {
    expect(generateOutcome(new ApiError(500, 'INTERNAL', 'Internal Server Error'))).toEqual({
      kind: 'refused',
      line: "The server didn't make the draft. Try again.",
      retry: true,
    });
  });
  it('says when the food rules changed while the plan was being made, and offers to try again (O530)', () => {
    expect(
      generateOutcome(
        new ApiError(
          409,
          'FOOD_RULES_CHANGED',
          "The client's food rules changed while the plan was being made. Try again",
        ),
      ),
    ).toEqual({
      kind: 'refused',
      line: "The client's food rules changed while the plan was being made. Try again.",
      retry: true,
    });
  });
  it('maps each refusal to its state', () => {
    expect(generateOutcome(new ApiError(422, 'SOLVER_FAILED', 'Plan generation failed'))).toEqual({
      kind: 'failed',
    });
    expect(generateOutcome(new ApiError(422, 'NO_ACTIVE_GOAL', 'Plan generation failed'))).toEqual({
      kind: 'nogoal',
    });
    expect(
      generateOutcome(
        new ApiError(
          429,
          'QUOTA_EXCEEDED',
          'Monthly plan generation quota exceeded',
          'used 5 of 5',
        ),
      ),
    ).toEqual({ kind: 'refused', line: 'Monthly plan generation quota exceeded.', retry: false });
    expect(
      generateOutcome(
        new ApiError(
          422,
          'CLIENT_PROFILE_INCOMPLETE',
          'Plan generation failed',
          JSON.stringify({
            code: 'CLIENT_PROFILE_INCOMPLETE',
            missing: ['heightCm', 'activityLevel'],
          }),
        ),
      ),
    ).toEqual({
      kind: 'refused',
      line: "The client's height and activity level are missing. Add them to the client's profile first.",
      retry: false,
    });
  });
  it.each([new TypeError('Failed to fetch'), new DOMException('timed out', 'TimeoutError')])(
    'a dropped connection or no answer in time can be tried again',
    (error) => {
      expect(generateOutcome(error)).toEqual({
        kind: 'refused',
        line: 'The connection dropped before the draft arrived. Try again.',
        retry: true,
      });
    },
  );
});

describe('review fixes', () => {
  const q = <T>(data: T | undefined, isError = false) => ({ data, isError });
  it('an empty draft (O17) reads as no plan, so Generate fills it', () => {
    const empty = { ...plan('DRAFT'), items: [] };
    expect(
      planDeckState({
        detail: q(detail()),
        planId: 'p3',
        plan: q(empty),
        drift: q(drift()),
        diff: q<PlanDiff>(undefined),
        generating: false,
        generateError: null,
      }).kind,
    ).toBe('none');
  });
  it('a profile refusal whose detail is not JSON still says what to do', () => {
    expect(
      generateOutcome(
        new ApiError(422, 'CLIENT_PROFILE_INCOMPLETE', 'Plan generation failed', 'oops'),
      ),
    ).toEqual({
      kind: 'refused',
      line: "The client's profile is missing details. Add them first.",
      retry: false,
    });
  });
  it('Escape stays with a field or an open dialog', () => {
    expect(escapeGoesBack({ tagName: 'TEXTAREA' } as unknown as EventTarget, false)).toBe(false);
    expect(escapeGoesBack({ tagName: 'INPUT' } as unknown as EventTarget, false)).toBe(false);
    expect(escapeGoesBack({ tagName: 'BUTTON' } as unknown as EventTarget, false)).toBe(true);
    expect(escapeGoesBack(null, true)).toBe(false);
  });
  it('the PDF is named by the first name', () => {
    expect(pdfName('  adnan khan ')).toBe('Adnan-Diet-Plan.pdf');
    expect(pdfName('عدنان')).toBe('Client-Diet-Plan.pdf');
    expect(pdfName('')).toBe('Client-Diet-Plan.pdf');
    expect(pdfName('x'.repeat(60))).toBe(`X${'x'.repeat(39)}-Diet-Plan.pdf`);
  });
});

describe('fix round 2: failures read by their cause (owner error rule)', () => {
  const base = {
    planId: null,
    plan: { data: undefined, isError: false },
    drift: { data: undefined, isError: false },
    diff: { data: undefined, isError: false },
    generating: false,
    generateError: null,
  };
  const failure = (error: unknown) =>
    planDeckState({ ...base, detail: { data: undefined, isError: true, error } });
  it('a 404, a 403, a 500, a dropped request and a bug each say their own thing', () => {
    expect(failure(new ApiError(404, 'NOT_FOUND', 'Not found'))).toMatchObject({
      failure: 'missing',
    });
    expect(failure(new ApiError(403, 'FORBIDDEN', 'No'))).toMatchObject({ failure: 'denied' });
    expect(failure(new ApiError(500, 'INTERNAL', 'Oops'))).toMatchObject({ failure: 'server' });
    expect(failure(new TypeError('Failed to fetch'))).toMatchObject({ failure: 'offline' });
    expect(failure(new Error('undefined is not a function'))).toMatchObject({ failure: 'bug' });
  });
  it('a read that fails after a save never says nothing was changed', () => {
    const shown = { data: { plan: { id: 'p1' }, items: [] }, isError: false };
    const state = planDeckState({
      ...base,
      planId: 'p1',
      plan: shown as unknown as Parameters<typeof planDeckState>[0]['plan'],
      detail: { data: undefined, isError: true, error: new ApiError(500, 'INTERNAL', 'Oops') },
    });
    expect(state).toMatchObject({ kind: 'error', failure: 'again' });
    expect(READ_FAILURE_LINE.again).not.toContain('Nothing was changed');
  });
  it('a generate that fails in our code does not claim the connection dropped', () => {
    expect(generateOutcome(new Error('boom'))).toEqual({
      kind: 'refused',
      line: 'Something went wrong on this screen before the draft arrived. Nothing was changed.',
      retry: true,
    });
  });
});

describe('a draft with waiting changes (O783, O796, O798)', () => {
  const draft = plan('DRAFT');
  const PEANUT: Restriction[] = [restriction('ALLERGY_SEVERE', 'allergen:peanut')];
  const waiting = (over: { kcal?: number | null; isBuilt?: boolean } = {}) => {
    const foods = draft.items.map(answeredFood);
    const changed = foods.map((f) =>
      f.id === 'i4' ? { ...f, amount: null, kcal: over.kcal ?? null, isOpen: true } : f,
    );
    const built = { ...answeredFood(item('new-1', 1, 2, 'egg', 50, 0)), kcal: null, isOpen: true };
    return planDeckView({
      detail: detail({}, PEANUT),
      plan: draft,
      drift: drift(),
      diff: null,
      drawn: {
        foods: over.isBuilt ? [...foods, built] : changed,
        drift: drift(),
        open: new Set([over.isBuilt ? '1.2' : '1.1']),
      },
    });
  };
  const optionOf = (v: ReturnType<typeof waiting>, key: string) =>
    v.meals.flatMap((m) => m.options).find((o) => o.key === key);
  it('a changed option keeps the last figure and is marked as open', () => {
    const option = optionOf(waiting(), '1.1');
    expect(option).toMatchObject({ kcal: '683', isOpen: true });
    expect(option?.sheet.rows[0]).toMatchObject({ amount: null, kcal: null, isOpen: true });
  });
  it('an option built by hand has a dash until the check has answered, and no alert', () => {
    const option = optionOf(waiting({ isBuilt: true }), '1.2');
    expect(option).toMatchObject({ kcal: '–', isOpen: true, sheet: { total: { kcal: null } } });
  });
  it.each([
    [true, 'Refused: contains peanut, a severe allergy for this client.'],
    [false, 'Contains peanut, a severe allergy for this client.'],
  ])('a food refused by the server is named in the bar and on its row', (isFromSave, row) => {
    const v = planDeckView({
      detail: detail({}, PEANUT),
      plan: draft,
      drift: { ...drift(), allergens: { ...drift().allergens, checkedAgainst: ['peanut'] } },
      diff: null,
      refused: { id: 'i4', allergen: 'peanut', title: 'x', isFromSave },
    });
    expect(v.refused).toEqual({
      key: '1.1',
      id: 'i4',
      line: 'Chicken breast in Lunch, option A contains peanut, a severe allergy for this client.',
    });
    expect(optionOf(v, '1.1')?.sheet.rows[0]?.refused).toBe(row);
  });
  it('a food that was not taken gets the same words where the coach is', () => {
    expect(
      refusedRow(
        { allergen: 'peanut', title: 'x' },
        { peanut: 'peanut, a severe allergy for this client' },
      ),
    ).toBe('Contains peanut, a severe allergy for this client.');
  });
});

describe('snacks (O813)', () => {
  const withMeals = (slots: PlanItem['mealSlot'][], items: PlanItem[] = []) => ({
    ...plan('DRAFT', { publishedAt: null }),
    items,
    meals: slots.map((mealSlot, mealIndex) => ({
      mealIndex,
      mealSlot,
      share: 0.2,
      aboutKcal: 204,
    })),
  });
  it('one is "Snack"; of two, the first is the morning one and the second the afternoon one', () => {
    const names = (slots: PlanItem['mealSlot'][]) =>
      view(withMeals(slots)).meals.map((x) => x.name);
    expect(names(['breakfast', 'lunch', 'snack', 'dinner'])).toEqual([
      'Breakfast',
      'Lunch',
      'Snack',
      'Dinner',
    ]);
    expect(names(['breakfast', 'snack', 'lunch', 'snack', 'dinner'])).toEqual([
      'Breakfast',
      'Morning snack',
      'Lunch',
      'Afternoon snack',
      'Dinner',
    ]);
  });
  it('an empty snack has no option, and its first one can be built by hand', () => {
    const snack = view(withMeals(['breakfast', 'snack'])).meals[1];
    expect(snack).toMatchObject({
      isSnack: true,
      options: [],
      aimKcal: '204',
      add: { letter: 'A', sheet: { title: 'Snack, option A', edit: { mealIndex: 1, option: 1 } } },
    });
  });
});
