import { useCallback, useState } from 'react';
import type { DeckMove } from './use-deck-state';

/**
 * A card's identity in the stack (web and native): its client id and how many times it was skipped. A skip
 * gives the card a new key, so the thrown card leaves on its own and a clean one is dealt at the back, as
 * the prototype's `fling()` removes the element and `renderStack` makes a new one (design.md 5.5).
 */
export const useCardKeys = (move: DeckMove) => {
  // Starts at the move already made, so a stack that mounts after a skip does not count it.
  const [skips, setSkips] = useState<{ n: number; of: ReadonlyMap<string, number> }>(() => ({
    n: move.n,
    of: new Map(),
  }));
  let now = skips;
  // Counted in the render that sees the skip, so the stack keys its cards right in that same render.
  if (move.kind === 'skip' && move.n !== skips.n) {
    now = { n: move.n, of: new Map(skips.of).set(move.id, (skips.of.get(move.id) ?? 0) + 1) };
    setSkips(now);
  }
  return useCallback((id: string) => `${id}:${now.of.get(id) ?? 0}`, [now]);
};
