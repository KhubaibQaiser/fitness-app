import { describe, expect, it } from 'vitest';
import type { DietaryPreview, Restriction } from '@gymos/contracts';
import {
  dietaryApplied,
  dietaryChanged,
  dietaryPutBack,
  dietaryRebased,
  dietaryToggled,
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

const conflict = (foodId: string, foodName: string, allergen: string, day = 1) => ({
  itemId: `${foodId}${allergen}${day}`,
  foodId,
  foodName,
  day,
  mealIndex: 1,
  allergen,
});
const preview = (conflicts: DietaryPreview['conflicts']): DietaryPreview => ({
  planFlagged: conflicts.length > 0,
  plan: { id: 'p', version: 3 },
  conflicts,
  ruleConflicts: [],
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
      sentence: 'Cheese omelette has milk. Lassi has milk. Cheese omelette has egg.',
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
  it('says nothing without a conflict', () => {
    expect(dietaryImpactBanner(preview([]))).toEqual([]);
    expect(dietaryImpactBanner(null)).toEqual([]);
  });
});
