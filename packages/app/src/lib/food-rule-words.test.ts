import { describe, expect, it } from 'vitest';
import { foodRuleInSearch, foodRuleSentences } from './food-rule-words';

const c = (foodName: string, rule: Parameters<typeof foodRuleInSearch>[0]) => ({
  foodId: foodName,
  foodName,
  rule,
});

describe('a food that breaks a food rule, in words (O529)', () => {
  it.each([
    ['halal', "isn't marked as halal", "aren't marked as halal", 'Not marked halal'],
    [
      'vegetarian',
      "isn't marked as vegetarian",
      "aren't marked as vegetarian",
      'Not marked vegetarian',
    ],
    ['vegan', "isn't marked as vegan", "aren't marked as vegan", 'Not marked vegan'],
    ['no_beef', 'has beef', 'have beef', 'Has beef'],
    ['no_pork', 'has pork', 'have pork', 'Has pork'],
    ['no_alcohol', 'has alcohol', 'have alcohol', 'Has alcohol'],
  ] as const)('%s: one food, two foods, and in the food search', (rule, one, many, search) => {
    expect(foodRuleSentences([c('qeema', rule)])).toEqual([`Qeema ${one}.`]);
    expect(foodRuleSentences([c('qeema', rule), c('egg', rule)])).toEqual([
      `Qeema and Egg ${many}.`,
    ]);
    expect(foodRuleInSearch(rule)).toBe(search);
  });
  it('one sentence for each rule, a food named once, and the rest as a number from five', () => {
    expect(
      foodRuleSentences([c('egg', 'vegan'), c('egg', 'vegan'), c('qeema', 'no_beef')]),
    ).toEqual(["Egg isn't marked as vegan.", 'Qeema has beef.']);
    const four = ['a', 'b', 'c', 'd'].map((f) => c(f, 'vegan'));
    expect(foodRuleSentences(four)).toEqual(["A, B, C and D aren't marked as vegan."]);
    expect(foodRuleSentences([...four, c('e', 'vegan')])).toEqual([
      "A, B, C and 2 more aren't marked as vegan.",
    ]);
    expect(foodRuleSentences([])).toEqual([]);
  });
});
