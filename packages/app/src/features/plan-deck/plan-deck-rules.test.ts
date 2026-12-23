import { describe, expect, it } from 'vitest';
import { rulesBlocked, ruleSentences, ruleSub, type RuleConflict } from './plan-deck-rules';

const c = (foodName: string, rule: RuleConflict['rule'], day = 1): RuleConflict => ({
  itemId: `${foodName}-${day}`,
  foodId: foodName,
  foodName,
  day,
  mealIndex: 0,
  rule,
});

describe('a food that breaks a food rule, in words (O501)', () => {
  it.each([
    ['halal', "Chicken breast isn't halal.", "Chicken breast and Egg aren't halal."],
    ['vegetarian', "Chicken breast isn't vegetarian.", "Chicken breast and Egg aren't vegetarian."],
    ['vegan', "Chicken breast isn't vegan.", "Chicken breast and Egg aren't vegan."],
    ['no_beef', 'Chicken breast has beef.', 'Chicken breast and Egg have beef.'],
    ['no_pork', 'Chicken breast has pork.', 'Chicken breast and Egg have pork.'],
    ['no_alcohol', 'Chicken breast has alcohol.', 'Chicken breast and Egg have alcohol.'],
  ] as const)('%s: one food, and two', (rule, one, two) => {
    expect(ruleSentences([c('chicken breast', rule)])).toEqual([one]);
    expect(ruleSentences([c('chicken breast', rule), c('egg', rule)])).toEqual([two]);
  });
  it('one sentence for each rule, a food in two options once, and the rest as a number from five', () => {
    expect(ruleSentences([c('egg', 'vegan'), c('egg', 'vegan', 2), c('mince', 'no_beef')])).toEqual(
      ["Egg isn't vegan.", 'Mince has beef.'],
    );
    const four = ['a', 'b', 'c', 'd'].map((f) => c(f, 'vegan'));
    expect(ruleSentences(four)).toEqual(["A, B, C and D aren't vegan."]);
    expect(ruleSentences([...four, c('e', 'vegan')])).toEqual(["A, B, C and 2 more aren't vegan."]);
  });
  it('the page says what to replace', () => {
    expect(ruleSub([c('egg', 'vegan')])).toBe("Egg isn't vegan. Replace it before you publish.");
    expect(ruleSub([c('egg', 'vegan'), c('milk', 'vegan')])).toBe(
      "Egg and Milk aren't vegan. Replace them before you publish.",
    );
  });
  it('the review sheet counts the options, and "it" or "them" follows the foods', () => {
    expect(rulesBlocked([])).toBeNull();
    expect(rulesBlocked([c('egg', 'vegan')])).toBe(
      "1 option breaks a food rule. Egg isn't vegan. Replace it first; a plan that breaks a food rule cannot be published.",
    );
    expect(rulesBlocked([c('egg', 'vegan'), c('egg', 'vegan', 2)])).toBe(
      "2 options break a food rule. Egg isn't vegan. Replace it first; a plan that breaks a food rule cannot be published.",
    );
    expect(rulesBlocked([c('egg', 'vegan'), c('milk', 'vegan')])).toBe(
      "1 option breaks a food rule. Egg and Milk aren't vegan. Replace them first; a plan that breaks a food rule cannot be published.",
    );
  });
});
