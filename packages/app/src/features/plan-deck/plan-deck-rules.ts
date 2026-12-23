import type { Food, PlanDrift } from '@gymos/contracts';

export type RuleConflict = PlanDrift['ruleConflicts'][number];

const NAMED = 3;
const and = new Intl.ListFormat('en-GB', { type: 'conjunction' });

const RULE_WORDS: Readonly<
  Record<RuleConflict['rule'], { one: string; many: string; search: string }>
> = {
  halal: { one: "isn't halal", many: "aren't halal", search: 'Not halal' },
  vegetarian: { one: "isn't vegetarian", many: "aren't vegetarian", search: 'Not vegetarian' },
  vegan: { one: "isn't vegan", many: "aren't vegan", search: 'Not vegan' },
  no_beef: { one: 'has beef', many: 'have beef', search: 'Contains beef' },
  no_pork: { one: 'has pork', many: 'have pork', search: 'Contains pork' },
  no_alcohol: { one: 'has alcohol', many: 'have alcohol', search: 'Contains alcohol' },
};

export const RULE_MARK = 'food rule';
export const RULE_STATE = 'breaks a food rule';
export const RULE_NOT_SAVED = "Not saved: this food breaks one of the client's dietary rules.";

export const ruleInSearch = (rule: Food['brokenRule']): string | null =>
  rule ? RULE_WORDS[rule].search : null;

const itOrThem = (conflicts: readonly RuleConflict[]) =>
  new Set(conflicts.map((c) => c.foodId)).size === 1 ? 'it' : 'them';

export const ruleSentences = (conflicts: readonly RuleConflict[]): string[] =>
  [...new Set(conflicts.map((c) => c.rule))].map((rule) => {
    const foods = new Map(
      conflicts.filter((c) => c.rule === rule).map((c) => [c.foodId, c.foodName]),
    );
    const names = [...foods.values()].map((n) => n.charAt(0).toUpperCase() + n.slice(1));
    const more = names.length - NAMED;
    const shown = more > 1 ? [...names.slice(0, NAMED), `${more} more`] : names;
    return `${and.format(shown)} ${RULE_WORDS[rule][names.length === 1 ? 'one' : 'many']}.`;
  });

export const ruleSub = (conflicts: readonly RuleConflict[]): string =>
  `${ruleSentences(conflicts).join(' ')} Replace ${itOrThem(conflicts)} before you publish.`;

export const rulesBlocked = (conflicts: readonly RuleConflict[]): string | null => {
  const options = new Set(conflicts.map((c) => `${c.mealIndex}.${c.day}`)).size;
  return options === 0
    ? null
    : `${options === 1 ? '1 option breaks' : `${options} options break`} a food rule. ${ruleSentences(conflicts).join(' ')} Replace ${itOrThem(conflicts)} first; a plan that breaks a food rule cannot be published.`;
};
