'use client';

import { useEffect, useId } from 'react';

const dirty = new Set<string>();

/** Whether any mounted task screen reports unsaved edits. */
export const hasUnsavedEdits = (): boolean => dirty.size > 0;

/**
 * A task screen reports its unsaved edits, so the shell's Close asks first (F6 requirement 2). Screens
 * call it as they're rebuilt; one that doesn't report closes at once, as it does today.
 */
export const useUnsavedEdits = (unsaved: boolean): void => {
  const id = useId();
  useEffect(
    function registerUnsavedTask() {
      if (!unsaved) return undefined;
      dirty.add(id);
      return () => {
        dirty.delete(id);
      };
    },
    [id, unsaved],
  );
};
