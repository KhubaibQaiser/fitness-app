'use client';

import { useEffect, useRef } from 'react';
import type { TamaguiElement } from 'tamagui';
import type { PlanDeckEditModel } from './use-plan-deck-edit';

export const usePlanDeckOptionSheet = (
  open: boolean,
  edit: Pick<PlanDeckEditModel, 'refocus' | 'renew'>,
  food: string | null = null,
) => {
  const body = useRef<TamaguiElement | null>(null);
  const done = useRef<HTMLButtonElement | null>(null);
  const field = useRef<HTMLInputElement | null>(null);
  const swap = useRef<HTMLElement | null>(null);
  const { refocus } = edit;
  useEffect(() => {
    const key = refocus.current;
    if (!open || key === null || !(body.current instanceof HTMLElement)) return;
    const target = body.current.querySelector<HTMLElement>(`[data-focus="${key}"]`);
    if (target === null) return;
    refocus.current = null;
    target.focus({ preventScroll: true });
  });
  const failed = edit.renew?.error ?? null;
  useEffect(() => {
    if (!open || failed === null || !(body.current instanceof HTMLElement)) return;
    body.current.querySelector('.sh-links + .nf')?.scrollIntoView({ block: 'nearest' });
  }, [open, failed]);
  useEffect(() => {
    if (!open || food === null || !(body.current instanceof HTMLElement)) return;
    swap.current = body.current.querySelector<HTMLElement>(`[data-focus="swap-${food}"]`);
    swap.current?.closest('li')?.scrollIntoView({ block: 'center' });
  }, [open, food]);
  return { body, done, field, swap };
};
