'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { toast, useReducedMotion } from '@gymos/ui';
import { forgetIntakeDraft, intakeDraftQueryOptions, useIntakeDrafts } from '../../../api';
import { useAppRouter } from '../../shell/use-app-router';
import { isDraftGone } from '../intake-save-options';
import { INTAKE_DRAFT_GONE, INTAKE_WARNING_MS } from '../intake-values';

export type IntakeDraftsShown = 'loading' | 'failed' | 'list';

export const useIntakeDraftsSheet = () => {
  const router = useAppRouter();
  const queryClient = useQueryClient();
  const reduced = useReducedMotion();
  const { data, isFetching, isError, refetch } = useIntakeDrafts();
  const [isOpen, setIsOpen] = useState(false);
  const [openingId, setOpeningId] = useState<string | null>(null);
  const firstRef = useRef<HTMLButtonElement | null>(null);
  const lastPress = useRef(0);
  useEffect(
    () => () => {
      lastPress.current += 1;
    },
    [],
  );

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
    router.push('/clients/new');
  };
  const load = async () => {
    const press = (lastPress.current += 1);
    const answer = await refetch({ cancelRefetch: false });
    if (press !== lastPress.current) return;
    if (answer.isSuccess && answer.data.items.length === 0) startNew();
  };
  const resume = async (draftId: string) => {
    const press = (lastPress.current += 1);
    setOpeningId(draftId);
    const isGone = await queryClient
      .query({ ...intakeDraftQueryOptions(draftId), staleTime: 0 })
      .then(
        () => false,
        (error: unknown) => isDraftGone(error),
      );
    if (isGone) forgetIntakeDraft(queryClient, draftId);
    if (press !== lastPress.current) return;
    close();
    if (isGone) toast.warning(INTAKE_DRAFT_GONE, undefined, INTAKE_WARNING_MS);
    else router.push(`/clients/new?draft=${draftId}`);
  };

  return {
    isOpen,
    items,
    shown,
    openingId,
    firstRef,
    reduced,
    close,
    startNew,
    resume: (draftId: string) => void resume(draftId),
    retry: () => void load(),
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
