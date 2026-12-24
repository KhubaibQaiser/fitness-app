'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import type { View } from 'react-native';
import { useGlassDeckMode } from '@gymos/ui';
import { publicConfigQueryOptions } from '../../../api';
import { HumanCheckError } from './human-check-error';
import { askTurnstile, type HumanAction, type HumanCheckSize } from './turnstile';

export const useHumanCheck = (onNeeded: () => void) => {
  const queryClient = useQueryClient();
  const theme = useGlassDeckMode();
  const slot = useRef<ComponentRef<typeof View>>(null);
  const asked = useRef<AbortController | null>(null);
  const [shown, setShown] = useState<HumanCheckSize | null>(null);
  useEffect(() => () => asked.current?.abort(), []);

  const ask = async (action: HumanAction): Promise<string | undefined> => {
    const { turnstileSiteKey } = await queryClient.query(publicConfigQueryOptions());
    if (turnstileSiteKey === undefined) return undefined;
    const host = slot.current as unknown;
    if (!(host instanceof HTMLElement)) throw new HumanCheckError('the form was left');
    asked.current?.abort();
    const current = new AbortController();
    asked.current = current;
    return await askTurnstile({
      host,
      siteKey: turnstileSiteKey,
      action,
      theme,
      signal: current.signal,
      onShown: (size) => {
        if (asked.current !== current) return;
        setShown(size);
        if (size !== null) onNeeded();
      },
    });
  };
  return { slot, shown, ask };
};

export type HumanCheckController = ReturnType<typeof useHumanCheck>;
