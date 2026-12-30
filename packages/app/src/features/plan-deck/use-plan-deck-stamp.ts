'use client';

import { useEffect, useEffectEvent, useState } from 'react';

export const PLAN_STAMP_MS = 1100;

export const usePlanDeckStamp = <Page extends object>({
  refetching,
  placed,
}: {
  refetching: boolean;
  placed: () => void;
}) => {
  const [page, setPage] = useState<Page | null>(null);
  const [due, setDue] = useState(false);
  const notifyPagePlaced = useEffectEvent(placed);

  useEffect(
    function scheduleStampDeadline() {
      if (page === null) return;
      const timer = setTimeout(() => setDue(true), PLAN_STAMP_MS);
      return () => clearTimeout(timer);
    },
    [page],
  );

  useEffect(
    function releaseStampWhenReady() {
      if (!due || refetching) return;
      setDue(false);
      setPage(null);
      notifyPagePlaced();
    },
    [due, refetching],
  );

  return {
    page,
    hold: (shown: Page) => setPage(shown),
    drop: () => {
      setDue(false);
      setPage(null);
    },
  };
};
