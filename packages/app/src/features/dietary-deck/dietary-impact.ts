import type { DietaryPreview } from '@gymos/contracts';
import { formatRestrictionLabel, type ReligiousCode } from '@gymos/core/nutrition';

const NAMED = 3;
const andList = new Intl.ListFormat('en', { type: 'conjunction' });
const orList = new Intl.ListFormat('en', { type: 'disjunction' });
const allergenWord = (code: string) => formatRestrictionLabel(code).toLowerCase();

const RULE_WORDS: Record<ReligiousCode, { one: string; many: string }> = {
  halal: { one: "isn't halal", many: "aren't halal" },
  vegetarian: { one: "isn't vegetarian", many: "aren't vegetarian" },
  vegan: { one: "isn't vegan", many: "aren't vegan" },
  no_beef: { one: 'has beef', many: 'have beef' },
  no_pork: { one: 'has pork', many: 'have pork' },
  no_alcohol: { one: 'has alcohol', many: 'have alcohol' },
};

const conflictsOf = (preview: DietaryPreview) => [
  ...new Map(preview.conflicts.map((c) => [`${c.foodId} ${c.allergen}`, c])).values(),
];

const ruleSentences = (preview: DietaryPreview): string[] => {
  const foods = new Map<ReligiousCode, Map<string, string>>();
  for (const c of preview.ruleConflicts)
    foods.set(c.rule, (foods.get(c.rule) ?? new Map<string, string>()).set(c.foodId, c.foodName));
  return [...foods].map(([rule, byId]) => {
    const names = [...byId.values()];
    const more = names.length - NAMED;
    const shown = more > 1 ? [...names.slice(0, NAMED), `${more} more`] : names;
    return `${andList.format(shown)} ${RULE_WORDS[rule][names.length === 1 ? 'one' : 'many']}.`;
  });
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
            ...conflictsOf(preview).map((c) => `${c.foodName} has ${allergenWord(c.allergen)}.`),
            ...ruleSentences(preview),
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
      ...ruleSentences(preview),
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
