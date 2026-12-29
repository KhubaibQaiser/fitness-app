'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { toast, useReducedMotion } from '@gymos/ui';
import {
  draftClientQueryOptions,
  forgetIntakeDraft,
  intakeDraftQueryOptions,
  refreshOnboarded,
  useIntakeDrafts,
  type DraftClient,
} from '../../../api';
import { useAppRouter } from '../../shell/use-app-router';
import { askForNewIntake } from '../intake-new-asked';
import { isDraftGone } from '../intake-save-options';
import { INTAKE_DRAFT_GONE, INTAKE_WARNING_MS } from '../intake-values';

export type IntakeDraftsShown = 'loading' | 'failed' | 'list';

type FoundDraft = { is: 'intake' } | { is: 'gone' } | { is: 'client'; client: DraftClient };
const OPEN_INTAKE: FoundDraft = { is: 'intake' };

export const useIntakeDraftsSheet = () => {
  const router = useAppRouter();
  const queryClient = useQueryClient();
  const reduced = useReducedMotion();
  const { data, isFetching, isError, refetch } = useIntakeDrafts();
  const [isOpen, setIsOpen] = useState(false);
  const [openingId, setOpeningId] = useState<string | null>(null);
  const firstRef = useRef<HTMLButtonElement | null>(null);
  const bodyRef = useRef<HTMLSpanElement | null>(null);
  const lastPress = useRef(0);
  useEffect(function invalidatePendingDraftActionsOnUnmount() {
    return () => {
      lastPress.current += 1;
    };
  }, []);

  const items = data?.items ?? [];
  const hasSettled = !isFetching && (data !== undefined || isError);
  const shown: IntakeDraftsShown =
    items.length > 0 ? 'list' : !hasSettled ? 'loading' : isError ? 'failed' : 'list';

  const close = () => {
    lastPress.current += 1;
    setOpeningId(null);
    setIsOpen(false);
  };
  const startNew = () => {
    close();
    askForNewIntake();
    router.push('/clients/new');
  };
  useEffect(
    function focusFirstDraftWhenListAppears() {
      if (shown === 'list' && document.activeElement === bodyRef.current) firstRef.current?.focus();
    },
    [shown],
  );
  const load = async () => {
    const press = (lastPress.current += 1);
    const answer = await refetch({ cancelRefetch: false });
    if (press !== lastPress.current) return;
    if (answer.isSuccess && answer.data.items.length === 0) startNew();
  };
  const findDraft = async (draftId: string): Promise<FoundDraft> => {
    try {
      await queryClient.query({ ...intakeDraftQueryOptions(draftId), staleTime: 0 });
      return OPEN_INTAKE;
    } catch (error) {
      if (!isDraftGone(error)) return OPEN_INTAKE;
    }
    return queryClient.query(draftClientQueryOptions(draftId)).then(
      (client) => (client === null ? { is: 'gone' } : { is: 'client', client }),
      () => OPEN_INTAKE,
    );
  };
  const resume = async (draftId: string) => {
    const press = (lastPress.current += 1);
    setOpeningId(draftId);
    const found = await findDraft(draftId);
    if (found.is === 'gone') forgetIntakeDraft(queryClient, draftId);
    if (found.is === 'client') refreshOnboarded(queryClient, draftId, draftId);
    if (press !== lastPress.current) return;
    close();
    if (found.is === 'gone') toast.warning(INTAKE_DRAFT_GONE, undefined, INTAKE_WARNING_MS);
    else if (found.is === 'client') {
      toast.success(`${found.client.name} was already added.`);
      router.push(`/clients/${draftId}`);
    } else router.push(`/clients/new?draft=${draftId}`);
  };

  return {
    isOpen,
    items,
    shown,
    openingId,
    firstRef,
    bodyRef,
    reduced,
    close,
    startNew,
    resume: (draftId: string) => void resume(draftId),
    retry: () => {
      bodyRef.current?.focus();
      void load();
    },
    onNew: () => {
      if (shown === 'list' && items.length === 0) {
        startNew();
        return;
      }
      setIsOpen(true);
      if (shown !== 'list') void load();
    },
  };
};

export type IntakeDraftsSheetModel = ReturnType<typeof useIntakeDraftsSheet>;
