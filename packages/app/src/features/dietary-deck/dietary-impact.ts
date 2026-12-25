import type { DietaryPreview } from '@gymos/contracts';
import { formatRestrictionLabel } from '@gymos/core/nutrition';
import { foodRuleSentences } from '../../lib/food-rule-words';

const NAMED = 3;
export const andList = new Intl.ListFormat('en-GB', { type: 'conjunction' });
const orList = new Intl.ListFormat('en-GB', { type: 'disjunction' });
const allergenWord = (code: string) => formatRestrictionLabel(code).toLowerCase();

const conflictsOf = (preview: DietaryPreview) => [
  ...new Map(preview.conflicts.map((c) => [`${c.foodId} ${c.allergen}`, c])).values(),
];

const allergenSentences = (preview: DietaryPreview): string[] => {
  const groups = new Map<string, Set<string>>();
  for (const { allergen, foodName } of preview.conflicts)
    groups.set(allergen, (groups.get(allergen) ?? new Set<string>()).add(foodName));
  return [...groups].map(([allergen, all]) => {
    const names = [...all];
    const more = names.length - NAMED;
    const shown = more > 1 ? [...names.slice(0, NAMED), `${more} more`] : names;
    return `${andList.format(shown)} ${names.length === 1 ? 'has' : 'have'} ${allergenWord(allergen)}.`;
  });
};

const withNoAllergen = ({ conflicts, ruleConflicts }: DietaryPreview) => {
  const named = new Set(conflicts.map((c) => c.foodName));
  return ruleConflicts.filter((c) => !named.has(c.foodName));
};

export const dietaryImpactBanner = (preview: DietaryPreview | null) =>
  preview === null || !preview.planFlagged || preview.plan === null
    ? []
    : [
        {
          key: 'impact',
          tone: 'flag' as const,
          icon: 'warn' as const,
          title: `Saving puts plan v${preview.plan.version} into Needs review`,
          sentence: [
            ...allergenSentences(preview),
            ...foodRuleSentences(withNoAllergen(preview)),
          ].join(' '),
        },
      ];

export const dietaryHoldWords = (preview: DietaryPreview) => {
  const conflicts = conflictsOf(preview);
  const allergic = new Set(conflicts.map((c) => c.foodId)).size;
  const count = new Set([...preview.conflicts, ...preview.ruleConflicts].map((c) => c.foodId)).size;
  const names = orList.format([...new Set(conflicts.map((c) => allergenWord(c.allergen)))]);
  return {
    title: `Hold plan v${preview.plan?.version ?? ''} for review?`,
    line: [
      ...(allergic === 0
        ? []
        : [
            allergic === 1
              ? `1 food in the published plan has ${names}.`
              : `${allergic} foods in the published plan have ${names}.`,
          ]),
      ...foodRuleSentences(preview.ruleConflicts),
      `Saving moves the plan to Needs review until ${count === 1 ? 'it changes' : 'they change'}.`,
    ].join(' '),
  };
};

export const isSameImpact = (a: DietaryPreview, b: DietaryPreview): boolean => {
  const keys = (preview: DietaryPreview) =>
    [
      ...conflictsOf(preview).map((c) => `${c.foodId} ${c.allergen}`),
      ...new Set(preview.ruleConflicts.map((c) => `${c.foodId} ${c.rule}`)),
    ]
      .sort()
      .join();
  return a.plan?.id === b.plan?.id && a.planFlagged === b.planFlagged && keys(a) === keys(b);
};
