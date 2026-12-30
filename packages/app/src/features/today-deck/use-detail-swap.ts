'use client';

import { useEffect, useState } from 'react';

/** The pane's content is replaced 120 ms into its 240 ms fade, when it has reached about .2 (3.7). */
export const DETAIL_SWAP_MS = 120;

/**
 * The desktop detail pane's swap (design.md 3.7): when the client changes, the old content fades toward 0;
 * 120 ms in it is replaced, and the new content shows at once at full opacity (it is a new element, so it
 * does not fade in). Under reduced motion, or with nothing shown yet, it is replaced at once.
 */
export const useDetailSwap = <T extends { id: string }>(client: T | null, reduced: boolean) => {
  const [shown, setShown] = useState(client);
  const changed = (client?.id ?? null) !== (shown?.id ?? null);
  const fading = changed && !reduced && shown !== null;

  useEffect(
    function scheduleDetailSwap() {
      if (!changed) {
        // Same client, newer data: draw it as it is now.
        setShown(client);
        return undefined;
      }
      if (reduced || shown === null) {
        setShown(client);
        return undefined;
      }
      const t = setTimeout(() => setShown(client), DETAIL_SWAP_MS);
      return () => clearTimeout(t);
    },
    [client, changed, reduced, shown],
  );

  return { shown, fading };
};
