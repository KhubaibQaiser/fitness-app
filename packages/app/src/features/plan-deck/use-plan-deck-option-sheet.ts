'use client';

import { useEffect, useRef } from 'react';
import type { TamaguiElement } from 'tamagui';
import type { PlanDeckEditModel } from './use-plan-deck-edit';

export const usePlanDeckOptionSheet = (open: boolean, edit: PlanDeckEditModel) => {
  const body = useRef<TamaguiElement | null>(null);
  const done = useRef<HTMLButtonElement | null>(null);
  const field = useRef<HTMLInputElement | null>(null);
  const { refocus } = edit;
  useEffect(() => {
    const key = refocus.current;
    if (!open || key === null || !(body.current instanceof HTMLElement)) return;
    const target = body.current.querySelector<HTMLElement>(`[data-focus="${key}"]`);
    if (target === null) return;
    refocus.current = null;
    target.focus({ preventScroll: true });
  });
  return { body, done, field };
};
