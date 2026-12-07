'use client';

import { useCallback, useState, type ReactNode } from 'react';
import { handoffFaceIn } from '../handoff/handoff-motion';
import { handoffStore } from '../handoff/handoff-store';
import { useHandoff } from '../handoff/use-handoff';

/** The panel's cover: Today's face for what it has now, and the skeleton once it was shown. */
export const useAuthHandoffCover = () => {
  const { today } = useHandoff();
  // The skeleton stays under the arriving face, so the face fades in over it and not over an empty panel.
  const [skeleton, setSkeleton] = useState<ReactNode>(null);
  if (today?.state === 'waiting' && skeleton === null) setSkeleton(today.face);
  /** Each layer fades in when it is first drawn: 260 ms on `out`, never before 120 ms. */
  const arrive = useCallback((node: unknown) => {
    if (node !== null) handoffFaceIn(node, handoffStore.elapsed());
  }, []);
  return { skeleton, card: today?.state === 'card' ? today.face : null, arrive };
};
