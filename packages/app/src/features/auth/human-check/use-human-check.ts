'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import type { View } from 'react-native';
import { freshPublicConfigQueryOptions, publicConfigQueryOptions } from '../../../api';
import type { AuthView } from '../auth-copy';
import { HumanCheckError } from './human-check-error';
import { askTurnstile, type HumanAction, type HumanCheckSize } from './turnstile';

export type HumanCheckBox = { shown: boolean; heldFocus: boolean };

export const useHumanCheck = (view: AuthView, onBox: (box: HumanCheckBox) => void) => {
  const queryClient = useQueryClient();
  const slot = useRef<ComponentRef<typeof View>>(null);
  const asked = useRef<AbortController | null>(null);
  const [shown, setShown] = useState<HumanCheckSize | null>(null);
  useEffect(
    function abortChallengeOnViewExit() {
      return () => asked.current?.abort();
    },
    [view],
  );

  const ask = async (action: HumanAction, wanted = false): Promise<string | undefined> => {
    const known = await queryClient.query(publicConfigQueryOptions());
    const { turnstileSiteKey } =
      wanted && known.turnstileSiteKey === undefined
        ? await queryClient.query(freshPublicConfigQueryOptions())
        : known;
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
      signal: current.signal,
      onShown: (size, heldFocus) => {
        if (asked.current !== current) return;
        setShown(size);
        onBox({ shown: size !== null, heldFocus });
      },
    });
  };
  return { slot, shown, ask };
};

export type HumanCheckController = ReturnType<typeof useHumanCheck>;
