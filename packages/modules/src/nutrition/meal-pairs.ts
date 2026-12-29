export const pairMeals = <B extends { slot: string }, A extends { slot: string }>(
  before: readonly B[],
  after: readonly A[],
  likeness: (b: B, a: A) => number,
): { before: B; after: A; score: number }[] => {
  const taken = new Set<B | A>();
  return before
    .flatMap((b) =>
      after
        .filter((a) => a.slot === b.slot)
        .map((a) => ({ before: b, after: a, score: likeness(b, a) })),
    )
    .sort((x, y) => y.score - x.score)
    .filter(({ before: b, after: a }) => {
      if (taken.has(b) || taken.has(a)) return false;
      taken.add(b).add(a);
      return true;
    });
};
