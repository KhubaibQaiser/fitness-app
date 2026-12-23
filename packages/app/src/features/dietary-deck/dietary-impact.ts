import type { DietaryPreview } from '@gymos/contracts';
import { formatRestrictionLabel, type ReligiousCode } from '@gymos/core/nutrition';

const NAMED = 3;
const andList = new Intl.ListFormat('en', { type: 'conjunction' });
const orList = new Intl.ListFormat('en', { type: 'disjunction' });
const allergenWord = (code: string) => formatRestrictionLabel(code).toLowerCase();

const RULE_WORDS: Record<ReligiousCode, { one: string; many: string }> = {
  halal: { one: "isn't marked as halal", many: "aren't marked as halal" },
  vegetarian: { one: "isn't marked as vegetarian", many: "aren't marked as vegetarian" },
  vegan: { one: "isn't marked as vegan", many: "aren't marked as vegan" },
  no_beef: { one: 'has beef', many: 'have beef' },
  no_pork: { one: 'has pork', many: 'have pork' },
  no_alcohol: { one: 'has alcohol', many: 'have alcohol' },
};

const conflictsOf = (preview: DietaryPreview) => [
  ...new Map(preview.conflicts.map((c) => [`${c.foodId} ${c.allergen}`, c])).values(),
];

type Named = { key: string; foodName: string; one: string; many: string };

const sentences = (found: readonly Named[]): string[] => {
  const groups = new Map<string, { one: string; many: string; names: Set<string> }>();
  for (const { key, foodName, one, many } of found) {
    const group = groups.get(key) ?? { one, many, names: new Set<string>() };
    group.names.add(foodName);
    groups.set(key, group);
  }
  return [...groups.values()].map(({ one, many, names: all }) => {
    const names = [...all];
    const more = names.length - NAMED;
    const shown = more > 1 ? [...names.slice(0, NAMED), `${more} more`] : names;
    return `${andList.format(shown)} ${names.length === 1 ? one : many}.`;
  });
};

const allergenSentences = (preview: DietaryPreview): string[] =>
  sentences(
    preview.conflicts.map(({ allergen, foodName }) => ({
      key: allergen,
      foodName,
      one: `has ${allergenWord(allergen)}`,
      many: `have ${allergenWord(allergen)}`,
    })),
  );

const ruleSentences = (found: DietaryPreview['ruleConflicts']): string[] =>
  sentences(found.map(({ rule, foodName }) => ({ key: rule, foodName, ...RULE_WORDS[rule] })));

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
          sentence: [...allergenSentences(preview), ...ruleSentences(withNoAllergen(preview))].join(
            ' ',
          ),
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
      ...ruleSentences(preview.ruleConflicts),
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
