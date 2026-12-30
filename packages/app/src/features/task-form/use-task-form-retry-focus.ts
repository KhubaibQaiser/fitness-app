'use client';

import { useEffect, useRef, type RefObject } from 'react';
import type { TaskFormState } from './task-form-types';

export const useTaskFormRetryFocus = (state: TaskFormState, page: RefObject<unknown>) => {
  const before = useRef(state);
  useEffect(
    function restorePageFocusAfterRetry() {
      const retried = before.current === 'failed' && state !== 'failed';
      before.current = state;
      if (
        retried &&
        document.activeElement === document.body &&
        page.current instanceof HTMLElement
      )
        page.current.focus({ preventScroll: true });
    },
    [state, page],
  );
};
