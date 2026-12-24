import { describe, expect, it } from 'vitest';
import { rulesBlocked, ruleSub, type RuleConflict } from './plan-deck-rules';

const c = (foodName: string, rule: RuleConflict['rule'], day = 1): RuleConflict => ({
  itemId: `${foodName}-${day}`,
  foodId: foodName,
  foodName,
  day,
  mealIndex: 0,
  rule,
});

describe('a food that breaks a food rule, in words (O501, O529)', () => {
  it('the page says what to replace', () => {
    expect(ruleSub([c('egg', 'vegan')])).toBe(
      "Egg isn't marked as vegan. Replace it before you publish.",
    );
    expect(ruleSub([c('egg', 'vegan'), c('milk', 'vegan')])).toBe(
      "Egg and Milk aren't marked as vegan. Replace them before you publish.",
    );
  });
  it('the review sheet counts the options, and "it" or "them" follows the foods', () => {
    expect(rulesBlocked([])).toBeNull();
    expect(rulesBlocked([c('egg', 'vegan')])).toBe(
      "1 option breaks a food rule. Egg isn't marked as vegan. Replace it first; a plan that breaks a food rule can't be published.",
    );
    expect(rulesBlocked([c('egg', 'vegan'), c('egg', 'vegan', 2)])).toBe(
      "2 options break a food rule. Egg isn't marked as vegan. Replace it first; a plan that breaks a food rule can't be published.",
    );
    expect(rulesBlocked([c('egg', 'vegan'), c('milk', 'vegan')])).toBe(
      "1 option breaks a food rule. Egg and Milk aren't marked as vegan. Replace them first; a plan that breaks a food rule can't be published.",
    );
  });
});
