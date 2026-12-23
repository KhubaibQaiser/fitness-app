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
): DietaryEdits => {
  const add = edits.add.filter((r) => r.code !== item.code);
  const drop = edits.drop.filter((code) => code !== item.code);
  const onFile = has(filed, item.code);
  if (has(dietaryApplied(filed, edits), item.code))
    return { add, drop: onFile ? [...drop, item.code] : drop };
  return { add: onFile ? add : [...add, item], drop };
};

export const dietaryChanged = (filed: readonly Restriction[], edits: DietaryEdits): boolean =>
  edits.add.some((r) => !has(filed, r.code)) || edits.drop.some((code) => has(filed, code));

export const dietaryAsShown = (
  list: readonly Restriction[],
  edits: DietaryEdits,
  tried: readonly string[],
): DietaryEdits => ({
  add: list,
  drop: [...edits.drop, ...tried.filter((code) => !has(list, code))],
});
