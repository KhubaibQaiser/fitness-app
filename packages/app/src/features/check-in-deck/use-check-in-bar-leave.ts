'use client';

import { useEffect, useState } from 'react';

/** The bar drops and fades over this long before it is gone (design 7.4 step 4). */
const LEAVE_MS = 180;

/** Keeps the action bar on screen, leaving, for its drop after the form closes. */
export const useCheckInBarLeave = (formOpen: boolean): boolean => {
  const [leaving, setLeaving] = useState(false);
  const [was, setWas] = useState(formOpen);
  if (was !== formOpen) {
    setWas(formOpen);
    setLeaving(!formOpen);
  }
  useEffect(
    function hideActionBarAfterExit() {
      if (!leaving) return undefined;
      const t = setTimeout(() => setLeaving(false), LEAVE_MS);
      return () => clearTimeout(t);
    },
    [leaving],
  );
  return leaving;
};
