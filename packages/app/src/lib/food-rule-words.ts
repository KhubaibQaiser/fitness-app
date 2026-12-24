import type { ReligiousCode } from '@gymos/core/nutrition';

type BrokenRule = { foodId: string; foodName: string; rule: ReligiousCode };

const NAMED = 3;
const and = new Intl.ListFormat('en-GB', { type: 'conjunction' });

const WORDS: Readonly<Record<ReligiousCode, { one: string; many: string; search: string }>> = {
  halal: {
    one: "isn't marked as halal",
    many: "aren't marked as halal",
    search: 'Not marked halal',
  },
  vegetarian: {
    one: "isn't marked as vegetarian",
    many: "aren't marked as vegetarian",
    search: 'Not marked vegetarian',
  },
  vegan: {
    one: "isn't marked as vegan",
    many: "aren't marked as vegan",
    search: 'Not marked vegan',
  },
  no_beef: { one: 'has beef', many: 'have beef', search: 'Has beef' },
  no_pork: { one: 'has pork', many: 'have pork', search: 'Has pork' },
  no_alcohol: { one: 'has alcohol', many: 'have alcohol', search: 'Has alcohol' },
};

export const FOOD_RULE_NOT_SAVED = "Not saved: this food breaks one of the client's food rules.";

export const foodRuleInSearch = (rule: ReligiousCode): string => WORDS[rule].search;

export const foodRuleSentences = (conflicts: readonly BrokenRule[]): string[] =>
  [...new Set(conflicts.map((c) => c.rule))].map((rule) => {
    const foods = new Map(
      conflicts.filter((c) => c.rule === rule).map((c) => [c.foodId, c.foodName]),
    );
    const names = [...foods.values()].map((n) => n.charAt(0).toUpperCase() + n.slice(1));
    const more = names.length - NAMED;
    const shown = more > 1 ? [...names.slice(0, NAMED), `${more} more`] : names;
    return `${and.format(shown)} ${WORDS[rule][names.length === 1 ? 'one' : 'many']}.`;
  });
