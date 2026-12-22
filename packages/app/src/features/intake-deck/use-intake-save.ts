'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { ApiError, type IntakeDraft, type IntakeDraftInput } from '@gymos/contracts';
import { intakeSaveOptions } from './intake-save-options';
import type { IntakeVisit } from './use-intake-visit';

export type IntakeSaveState = 'none' | 'saving' | 'saved' | 'failed';

/** What the alert region says after a failed save (design 5.2; the server's own words for one too large, 6). */
const failureWords = (error: unknown): string =>
  error instanceof ApiError && error.code === 'DRAFT_TOO_LARGE'
    ? error.title
    : 'The draft was not saved. Everything you entered is still here.';

/**
 * The draft's autosave (design 5.2, O437). `current` is the intake as it stands and `blank` an untouched one, or
 * null until the coach's settings (and a resumed draft) are here. The screen calls `save` when a step changes, a
 * field is left or a choice is pressed; nothing is sent when nothing changed. Leaving the screen saves what is
 * left, and ends the visit once it is all saved; a failed save keeps the intake as it was, with its Retry.
 */
export const useIntakeSave = (
  { resumeId, onSaved, onLeft }: IntakeVisit,
  current: IntakeDraftInput | null,
  blank: IntakeDraftInput | null,
) => {
  const queryClient = useQueryClient();
  const scope = useId();
  const draftId = useRef(resumeId);
  // What the last save sent, or what a resumed draft held.
  const [sent, setSent] = useState<string | null>(null);
  const waiting = useRef(0);
  const away = useRef(false);
  const closing = useRef(false);
  const options = intakeSaveOptions(queryClient, draftId, scope);
  const mutation = useMutation({
    ...options,
    onSettled: (_draft: IntakeDraft | undefined, error: Error | null) => {
      waiting.current -= 1;
      if (away.current && waiting.current === 0 && error === null) onLeft();
    },
  });

  const send = (input: IntakeDraftInput) => {
    setSent(JSON.stringify(input));
    waiting.current += 1;
    mutation.mutate(input, {
      onSuccess: (draft) => {
        if (!closing.current) onSaved(draft.id);
      },
    });
  };
  const known = sent ?? JSON.stringify(blank);
  const save = (input: IntakeDraftInput) => {
    if (current === null) return;
    if (JSON.stringify(input) !== known || mutation.isError) send(input);
  };
  const changed = current !== null && JSON.stringify(current) !== known;
  const unsaved = changed || mutation.isPending || mutation.isError;

  // A reload or a closed tab warns while something is not saved (design 8).
  useEffect(() => {
    if (!unsaved) return undefined;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [unsaved]);

  const leave = useRef<(() => void) | null>(null);
  useEffect(() => {
    leave.current = () => {
      if (changed) save(current);
      else if (sent !== null && !unsaved) onLeft();
    };
  });
  useLayoutEffect(() => {
    away.current = false;
    closing.current = false;
    return () => {
      away.current = true;
      // After this commit: Strict Mode runs the effect again at once, which is not a leave.
      queueMicrotask(() => {
        if (away.current) leave.current?.();
      });
    };
  }, []);

  const state: IntakeSaveState = mutation.isPending
    ? 'saving'
    : mutation.isError
      ? 'failed'
      : sent === null
        ? 'none'
        : 'saved';
  return {
    state,
    alert: mutation.isError ? failureWords(mutation.error) : '',
    save,
    retry: () => {
      if (current !== null) send(current);
    },
    /** The coach pressed Close: a first save that lands now leaves the address to that navigation. */
    closing: () => {
      closing.current = true;
    },
    /** A resumed draft is on screen: this is what is saved already. */
    resumed: (input: IntakeDraftInput) => setSent(JSON.stringify(input)),
  };
};
