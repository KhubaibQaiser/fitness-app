import type { Restriction } from '@gymos/contracts';
import { formatRestrictionLabel } from '@gymos/core/nutrition';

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
export type DietaryTry = DietaryList & { madeFrom: readonly Restriction[] };

export const dietaryUnsaved = (
  newest: readonly Restriction[],
  edits: DietaryEdits,
): Restriction[] => edits.add.filter((r) => !has(newest, r.code));

export const dietaryMayBeTakenOff = (
  newest: DietaryList,
  edits: DietaryEdits,
  tried: DietaryTry,
): boolean => {
  const isOnlyOthersSave = newest.version === tried.version + 1;
  return dietaryUnsaved(newest.restrictions, edits).some(
    ({ code }) => has(tried.restrictions, code) && (!isOnlyOthersSave || has(tried.madeFrom, code)),
  );
};

export const dietaryRebased = (
  newest: readonly Restriction[],
  edits: DietaryEdits,
  putBack: readonly string[],
): DietaryEdits => ({
  add: dietaryUnsaved(newest, edits),
  drop: edits.drop.filter((code) => has(newest, code) && !putBack.includes(code)),
});

export const dietaryLabel = ({ code, note }: Restriction): string =>
  note ?? formatRestrictionLabel(code);
