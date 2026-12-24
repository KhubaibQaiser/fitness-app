import type { PlanDrift } from '@gymos/contracts';
import { foodRuleSentences } from '../../lib/food-rule-words';

export type RuleConflict = PlanDrift['ruleConflicts'][number];

export const RULE_MARK = 'food rule';
export const RULE_STATE = 'breaks a food rule';

const itOrThem = (conflicts: readonly RuleConflict[]) =>
  new Set(conflicts.map((c) => c.foodId)).size === 1 ? 'it' : 'them';

export const ruleSub = (conflicts: readonly RuleConflict[]): string =>
  `${foodRuleSentences(conflicts).join(' ')} Replace ${itOrThem(conflicts)} before you publish.`;

export const rulesBlocked = (conflicts: readonly RuleConflict[]): string | null => {
  const options = new Set(conflicts.map((c) => `${c.mealIndex}.${c.day}`)).size;
  return options === 0
    ? null
    : `${options === 1 ? '1 option breaks' : `${options} options break`} a food rule. ${foodRuleSentences(conflicts).join(' ')} Replace ${itOrThem(conflicts)} first; a plan that breaks a food rule can't be published.`;
};
