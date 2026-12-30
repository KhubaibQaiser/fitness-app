import { useState } from 'react';
import { gdLensMove, type GdListLayout } from '../gd-list-logic';

/**
 * How the lens reaches `index` (9.16): `spring`, or `cut` when it was off or the row is more than a viewport
 * away. Derived while rendering from the previous index, React's documented way, so the first frame of a move is right.
 */
export const useGdLensMove = (
  index: number | null,
  layout: GdListLayout,
  viewportHeight: number,
) => {
  const [seen, setSeen] = useState({ index, from: null as number | null });
  if (seen.index !== index) setSeen({ index, from: seen.index });
  return index === null ? 'cut' : gdLensMove(seen.from, index, layout, viewportHeight);
};
