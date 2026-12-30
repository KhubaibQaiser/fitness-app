'use client';

import { useCallback, type RefObject } from 'react';

/** Keeps the screen's focus ref connected to the web verdict heading. */
export const useCheckInVerdictHeading = (titleRef: RefObject<{ focus: () => void } | null>) =>
  useCallback(
    (title: HTMLHeadingElement | null) => {
      titleRef.current = title;
    },
    [titleRef],
  );
