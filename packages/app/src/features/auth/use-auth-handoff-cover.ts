'use client';

import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { handoffFaceIn } from '../handoff/handoff-motion';
import { HANDOFF, handoffWait } from '../handoff/handoff-spec';
import { handoffStore } from '../handoff/handoff-store';
import { useHandoff } from '../handoff/use-handoff';

/** The panel's cover: Today's face for what it has now, and the skeleton once it was shown. */
export const useAuthHandoffCover = () => {
  const { today } = useHandoff();
  // The skeleton is drawn only if Today still waits when the face is due (120 ms). It then stays under the
  // arriving face, so the face fades in over it and not over an empty panel.
  const [skeleton, setSkeleton] = useState<ReactNode>(null);
  useEffect(function waitBeforeShowingHandoffSkeleton() {
    const timer = setTimeout(
      () => {
        const now = handoffStore.get().today;
        if (now?.state === 'waiting') setSkeleton(now.face);
      },
      handoffWait(HANDOFF.face.at, handoffStore.elapsed()),
    );
    return () => clearTimeout(timer);
  }, []);
  /** Each layer fades in when it is first drawn: 260 ms on the script's `out`, never before 120 ms. */
  const arrive = useCallback((node: unknown) => {
    if (node !== null) handoffFaceIn(node);
  }, []);
  return { skeleton, card: today?.state === 'card' ? today.face : null, arrive };
};
