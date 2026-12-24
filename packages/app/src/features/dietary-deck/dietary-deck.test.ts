import { describe, expect, it } from 'vitest';
import type { DietaryPreview, Restriction } from '@gymos/contracts';
import {
  dietaryApplied,
  dietaryChanged,
  dietaryMayBeTakenOff,
  dietaryPutBack,
  dietaryRebased,
  dietaryToggled,
  dietaryUnsaved,
  NO_EDITS,
} from './dietary-edits';
import { dietaryHoldWords, dietaryImpactBanner } from './dietary-impact';

const PEANUT: Restriction = { type: 'ALLERGY_SEVERE', code: 'allergen:peanut' };
const MILK: Restriction = { type: 'ALLERGY_SEVERE', code: 'allergen:milk' };
const MILD: Restriction = { type: 'ALLERGY_MILD', code: 'allergen:egg', note: 'boiled only' };
const DISLIKE: Restriction = { type: 'DISLIKE', code: 'food:okra' };

describe('the edits', () => {
  it('keeps every restriction on file that has no chip', () => {
    const edits = dietaryToggled([PEANUT, DISLIKE], NO_EDITS, MILK);
    expect(dietaryApplied([PEANUT, DISLIKE], edits)).toEqual([PEANUT, DISLIKE, MILK]);
  });
  it('keeps an allergy that was added elsewhere while the form was open', () => {
    const edits = dietaryToggled([DISLIKE], NO_EDITS, MILK);
    expect(dietaryApplied([DISLIKE, PEANUT], edits)).toEqual([DISLIKE, PEANUT, MILK]);
  });
  it('turns one off and on again as it was filed, which is no change', () => {
    const filed = [MILD];
    const off = dietaryToggled(filed, NO_EDITS, { type: 'ALLERGY_SEVERE', code: MILD.code });
    expect(dietaryApplied(filed, off)).toEqual([]);
    expect(dietaryChanged(filed, off)).toBe(true);
    const on = dietaryToggled(filed, off, { type: 'ALLERGY_SEVERE', code: MILD.code });
    expect(dietaryApplied(filed, on)).toEqual([MILD]);
    expect(dietaryChanged(filed, on)).toBe(false);
  });
  it('sees no change when a new one is taken back', () => {
    const edits = dietaryToggled([], dietaryToggled([], NO_EDITS, MILK), MILK);
    expect(dietaryChanged([], edits)).toBe(false);
  });
});

describe('the edits after a save with no clear answer', () => {
  const FISH: Restriction = { type: 'ALLERGY_SEVERE', code: 'allergen:fish' };
  it('keeps an entry on once this coach put it back, also when the lost save had removed it', () => {
    const off = dietaryToggled([PEANUT], NO_EDITS, PEANUT);
    const on = dietaryToggled([PEANUT], off, PEANUT, true);
    expect(dietaryApplied([PEANUT], on)).toEqual([PEANUT]);
    expect(dietaryApplied([], on)).toEqual([PEANUT]);
  });
  it('keeps an entry off once this coach took it back, also when the lost save had added it', () => {
    const on = dietaryToggled([PEANUT], NO_EDITS, MILK);
    const off = dietaryToggled([PEANUT], on, MILK, true);
    expect(dietaryApplied([PEANUT], off)).toEqual([PEANUT]);
    expect(dietaryApplied([PEANUT, MILK], off)).toEqual([PEANUT]);
  });
  it('puts an entry back as it was filed', () => {
    const off = dietaryToggled([MILD], NO_EDITS, MILD);
    const on = dietaryToggled([MILD], off, { type: 'ALLERGY_SEVERE', code: MILD.code }, true);
    expect(dietaryApplied([], on)).toEqual([MILD]);
  });
  it('leaves what this coach never touched as the newest list has it', () => {
    const edits = dietaryToggled([PEANUT, FISH], NO_EDITS, MILK, true);
    expect(dietaryApplied([PEANUT], edits)).toEqual([PEANUT, MILK]);
    expect(dietaryApplied([PEANUT, DISLIKE], edits)).toEqual([PEANUT, DISLIKE, MILK]);
  });
});

describe('an entry this coach took off that is on a newer list', () => {
  it.each<[string, Restriction]>([
    ['severe allergy', PEANUT],
    ['mild allergy', MILD],
    ['food rule', { type: 'RELIGIOUS', code: 'religious:halal' }],
    ['disliked food', DISLIKE],
    ['preferred food', { type: 'PREFERRED', code: 'preferred:f1', note: 'Daal' }],
  ])('puts a %s back as it is on that list', (_kind, entry) => {
    const edits = dietaryToggled([entry], NO_EDITS, entry);
    const back = dietaryPutBack([MILK, entry], edits, []);
    expect(back).toEqual([entry.code]);
    expect(dietaryApplied([MILK, entry], dietaryRebased([MILK, entry], edits, back))).toEqual([
      MILK,
      entry,
    ]);
  });
  it('leaves out one the unclear save still had, and one that is off the newer list', () => {
    const edits = { add: [], drop: [PEANUT.code, MILD.code] };
    expect(dietaryPutBack([PEANUT], edits, [PEANUT])).toEqual([]);
  });
  it('keeps only the changes the newer list does not have yet', () => {
    const edits = { add: [MILK, MILD], drop: [PEANUT.code, DISLIKE.code] };
    expect(dietaryRebased([MILK, DISLIKE], edits, [])).toEqual({
      add: [MILD],
      drop: [DISLIKE.code],
    });
  });
});

describe('an entry this coach added that is not on a newer list', () => {
  const edits = dietaryToggled([PEANUT], NO_EDITS, MILK);
  const tried = { version: 2, restrictions: [PEANUT, MILK], madeFrom: [PEANUT] };
  it.each([
    ['only others saved since the try', 3, tried, false],
    ['the try may have been stored and changed since', 4, tried, true],
    ['the list of the try had it already', 3, { ...tried, madeFrom: [PEANUT, MILK] }, true],
  ])('says whether somebody may have taken it off when %s', (_name, version, sent, expected) => {
    expect(dietaryMayBeTakenOff({ version, restrictions: [PEANUT] }, edits, sent)).toBe(expected);
  });
  it('stays in the edits', () => {
    expect(dietaryUnsaved([PEANUT], dietaryRebased([PEANUT], edits, []))).toEqual([MILK]);
  });
});

const conflict = (foodId: string, foodName: string, allergen: string, day = 1) => ({
  itemId: `${foodId}${allergen}${day}`,
  foodId,
  foodName,
  day,
  mealIndex: 1,
  allergen,
});
const preview = (
  conflicts: DietaryPreview['conflicts'],
  ruleConflicts: DietaryPreview['ruleConflicts'] = [],
): DietaryPreview => ({
  planFlagged: conflicts.length + ruleConflicts.length > 0,
  plan: { id: 'p', version: 3 },
  conflicts,
  ruleConflicts,
});
type Broken = DietaryPreview['ruleConflicts'][number];
const broken = (foodId: string, foodName: string, rule: Broken['rule'], day = 1): Broken => ({
  itemId: `${foodId}${day}`,
  foodId,
  foodName,
  day,
  mealIndex: 1,
  rule,
});

describe('the impact on the published plan', () => {
  it('names each food once, and says what a save does', () => {
    const two = preview([
      conflict('a', 'Cheese omelette', 'allergen:milk'),
      conflict('a', 'Cheese omelette', 'allergen:milk', 2),
      conflict('b', 'Lassi', 'allergen:milk'),
      conflict('a', 'Cheese omelette', 'allergen:egg'),
    ]);
    expect(dietaryImpactBanner(two)[0]).toMatchObject({
      title: 'Saving puts plan v3 into Needs review',
      sentence: 'Cheese omelette and Lassi have milk. Cheese omelette has egg.',
    });
    expect(dietaryHoldWords(two)).toEqual({
      title: 'Hold plan v3 for review?',
      line: '2 foods in the published plan have milk or egg. Saving moves the plan to Needs review until they change.',
    });
  });
  it('speaks of one food in the singular', () => {
    expect(dietaryHoldWords(preview([conflict('b', 'Lassi', 'allergen:milk')])).line).toBe(
      '1 food in the published plan has milk. Saving moves the plan to Needs review until it changes.',
    );
  });
  it('names the foods that break a food rule once each, up to three (O518)', () => {
    const vegan = (...names: string[]) => names.map((n) => broken(n, n, 'vegan'));
    const said = (rules: Broken[]) => dietaryImpactBanner(preview([], rules))[0]?.sentence;
    expect(
      said([broken('c', 'Chicken breast', 'vegan'), broken('c', 'Chicken breast', 'vegan', 2)]),
    ).toBe("Chicken breast isn't marked as vegan.");
    expect(said([...vegan('Egg', 'Milk'), broken('b', 'Beef mince', 'no_beef')])).toBe(
      "Egg and Milk aren't marked as vegan. Beef mince has beef.",
    );
    expect(said(vegan('A', 'B', 'C', 'D'))).toBe("A, B, C and D aren't marked as vegan.");
    expect(said(vegan('A', 'B', 'C', 'D', 'E'))).toBe("A, B, C and 2 more aren't marked as vegan.");
  });
  it('names three foods at most for an allergen, and foods with one name once', () => {
    const egg = (...ids: string[]) => ids.map((id) => conflict(id, `Egg ${id}`, 'allergen:egg'));
    expect(dietaryImpactBanner(preview(egg('a', 'b', 'c', 'd', 'e')))[0]?.sentence).toBe(
      'Egg a, Egg b, Egg c and 2 more have egg.',
    );
    const twins = preview([
      conflict('a', 'Egg scrambled', 'allergen:egg'),
      conflict('b', 'Egg scrambled', 'allergen:egg'),
    ]);
    expect(dietaryImpactBanner(twins)[0]?.sentence).toBe('Egg scrambled has egg.');
  });
  it('leaves a food out of the rule sentence when its allergen is already named', () => {
    const both = preview(
      [conflict('l', 'Lassi', 'allergen:milk')],
      [broken('l', 'Lassi', 'vegan'), broken('c', 'Chicken breast', 'vegan')],
    );
    expect(dietaryImpactBanner(both)[0]?.sentence).toBe(
      "Lassi has milk. Chicken breast isn't marked as vegan.",
    );
  });
  it('asks about an allergen and a food rule in one question', () => {
    const both = preview(
      [conflict('l', 'Lassi', 'allergen:milk')],
      [broken('l', 'Lassi', 'vegan'), broken('c', 'Chicken breast', 'vegan')],
    );
    expect(dietaryHoldWords(both).line).toBe(
      "1 food in the published plan has milk. Lassi and Chicken breast aren't marked as vegan. Saving moves the plan to Needs review until they change.",
    );
  });
  it('says nothing without a conflict', () => {
    expect(dietaryImpactBanner(preview([]))).toEqual([]);
    expect(dietaryImpactBanner(null)).toEqual([]);
  });
});
