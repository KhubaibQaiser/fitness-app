import type { DietaryPreview } from '@gymos/contracts';
import { formatRestrictionLabel } from '@gymos/core/nutrition';

const orList = new Intl.ListFormat('en', { type: 'disjunction' });
const allergenWord = (code: string) => formatRestrictionLabel(code).toLowerCase();

const conflictsOf = (preview: DietaryPreview) => [
  ...new Map(preview.conflicts.map((c) => [`${c.foodId} ${c.allergen}`, c])).values(),
];

export const dietaryImpactBanner = (preview: DietaryPreview | null) =>
  preview === null || !preview.planFlagged || preview.plan === null
    ? []
    : [
        {
          key: 'impact',
          tone: 'flag' as const,
          icon: 'warn' as const,
          title: `Saving puts plan v${preview.plan.version} into Needs review`,
          sentence: conflictsOf(preview)
            .map((c) => `${c.foodName} has ${allergenWord(c.allergen)}.`)
            .join(' '),
        },
      ];

export const dietaryHoldWords = (preview: DietaryPreview) => {
  const conflicts = conflictsOf(preview);
  const count = new Set(conflicts.map((c) => c.foodId)).size;
  const names = orList.format([...new Set(conflicts.map((c) => allergenWord(c.allergen)))]);
  return {
    title: `Hold plan v${preview.plan?.version ?? ''} for review?`,
    line:
      count === 1
        ? `1 food in the published plan has ${names}. Saving moves the plan to Needs review until it changes.`
        : `${count} foods in the published plan have ${names}. Saving moves the plan to Needs review until they change.`,
  };
};

export const isSameImpact = (a: DietaryPreview, b: DietaryPreview): boolean => {
  const keys = (preview: DietaryPreview) =>
    conflictsOf(preview)
      .map((c) => `${c.foodId} ${c.allergen}`)
      .sort()
      .join();
  return a.plan?.id === b.plan?.id && a.planFlagged === b.planFlagged && keys(a) === keys(b);
};
