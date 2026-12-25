'use client';

import type { UseMutationResult } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';

type Answers<Data> = { onSuccess: (data: Data) => void; onError: (error: Error) => void };

export const useAnsweredMutate = <Data, Variables>(
  mutation: UseMutationResult<Data, Error, Variables>,
) => {
  const waiting = useRef<Answers<Data> | null>(null);
  const isAway = useRef(false);

  useEffect(() => {
    isAway.current = false;
    return () => {
      isAway.current = true;
    };
  }, []);

  useEffect(() => {
    const on = waiting.current;
    if (on === null) return;
    if (mutation.status === 'error') {
      waiting.current = null;
      on.onError(mutation.error);
    } else if (mutation.status === 'success') {
      waiting.current = null;
      on.onSuccess(mutation.data);
    }
  }, [mutation.status]);

  return {
    send: (variables: Variables, on: Answers<Data>): boolean => {
      mutation.mutate(variables, {
        onSuccess: (data) => {
          waiting.current = null;
          on.onSuccess(data);
        },
        onError: (error) => {
          waiting.current = null;
          on.onError(error);
        },
      });
      if (isAway.current) {
        mutation.reset();
        return false;
      }
      waiting.current = on;
      return true;
    },
    drop: (): void => {
      waiting.current = null;
      mutation.reset();
    },
  };
};
