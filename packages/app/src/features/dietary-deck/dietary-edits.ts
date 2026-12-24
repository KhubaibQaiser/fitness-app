import type { Restriction } from '@gymos/contracts';

export type DietaryEdits = { add: readonly Restriction[]; drop: readonly string[] };

export const NO_EDITS: DietaryEdits = { add: [], drop: [] };

const has = (list: readonly Restriction[], code: string) => list.some((r) => r.code === code);

export const dietaryApplied = (
  filed: readonly Restriction[],
  edits: DietaryEdits,
): Restriction[] => [
  ...filed.filter((r) => !edits.drop.includes(r.code)),
  ...edits.add.filter((r) => !has(filed, r.code)),
];

export const dietaryToggled = (
  filed: readonly Restriction[],
  edits: DietaryEdits,
  item: Restriction,
  isKept = false,
): DietaryEdits => {
  const add = edits.add.filter((r) => r.code !== item.code);
  const drop = edits.drop.filter((code) => code !== item.code);
  const onFile = filed.find((r) => r.code === item.code);
  if (has(dietaryApplied(filed, edits), item.code))
    return { add, drop: isKept || onFile !== undefined ? [...drop, item.code] : drop };
  return { add: isKept || onFile === undefined ? [...add, onFile ?? item] : add, drop };
};

export const dietaryChanged = (filed: readonly Restriction[], edits: DietaryEdits): boolean =>
  edits.add.some((r) => !has(filed, r.code)) || edits.drop.some((code) => has(filed, code));

export const dietaryPutBack = (
  newest: readonly Restriction[],
  edits: DietaryEdits,
  tried: readonly Restriction[],
): string[] => edits.drop.filter((code) => has(newest, code) && !has(tried, code));

type DietaryList = { version: number; restrictions: readonly Restriction[] };

export const dietaryTakenOff = (
  newest: DietaryList,
  edits: DietaryEdits,
  tried: DietaryList,
): string[] => {
  const isOnlyOthersSave = newest.version === tried.version + 1;
  if (isOnlyOthersSave) return [];
  return edits.add
    .map((r) => r.code)
    .filter((code) => has(tried.restrictions, code) && !has(newest.restrictions, code));
};

export const dietaryRebased = (
  newest: readonly Restriction[],
  edits: DietaryEdits,
  undone: readonly string[],
): DietaryEdits => ({
  add: edits.add.filter((r) => !has(newest, r.code) && !undone.includes(r.code)),
  drop: edits.drop.filter((code) => has(newest, code) && !undone.includes(code)),
});
