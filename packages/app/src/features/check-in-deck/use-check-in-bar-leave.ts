'use client';

import { useEffect, useRef, useState } from 'react';

/** The bar drops and fades over this long before it is gone (design 7.4 step 4). */
const LEAVE_MS = 180;

/** Keeps the action bar on screen, leaving, for its drop after the form closes. */
export const useCheckInBarLeave = (formOpen: boolean): boolean => {
  const [leaving, setLeaving] = useState(false);
  const was = useRef(formOpen);
  useEffect(() => {
    if (was.current && !formOpen) {
      setLeaving(true);
      const t = setTimeout(() => setLeaving(false), LEAVE_MS);
      was.current = formOpen;
      return () => clearTimeout(t);
    }
    was.current = formOpen;
    return undefined;
  }, [formOpen]);
  return leaving;
};
