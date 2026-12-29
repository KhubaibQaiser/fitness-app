'use client';

import { useEffect, useEffectEvent, useRef, useState } from 'react';
import type { PlanSummary } from '@gymos/contracts';

export const usePlanDeckNotPublished = ({
  shownId,
  plans,
  say,
}: {
  shownId: string | null;
  plans: readonly PlanSummary[];
  say: (text: string) => void;
}) => {
  const [refusedId, setRefusedId] = useState<string | null>(null);
  const told = useRef(false);
  const draftOf = (id: string | null) => plans.find((p) => p.id === id && p.status === 'DRAFT');
  const draft = draftOf(refusedId);
  const line =
    draft === undefined || shownId === null || shownId === draft.id
      ? null
      : `Version ${draft.version} wasn't published. It is still saved as a draft.`;

  const announce = useEffectEvent(say);
  useEffect(
    function announceUnpublishedDraft() {
      if (line !== null) {
        told.current = true;
        announce(line);
      } else if (told.current && shownId !== null) {
        told.current = false;
        setRefusedId(null);
      }
    },
    [line, shownId],
  );

  return {
    line,
    refused: (planId: string) => {
      if (draftOf(planId) !== undefined) setRefusedId(planId);
    },
    forget: () => {
      told.current = false;
      setRefusedId(null);
    },
  };
};
