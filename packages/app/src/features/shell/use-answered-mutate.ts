'use client';

import type { UseMutationResult } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';

type Answers<Data> = {
  onSuccess: (data: Data) => void;
  onError: (error: unknown, wasAway: boolean) => void;
};

export const useAnsweredMutate = <Data, Variables>(
  mutation: UseMutationResult<Data, Error, Variables>,
) => {
  const isAway = useRef(false);
  const held = useRef<(() => void)[]>([]);

  useEffect(() => {
    isAway.current = false;
    held.current.splice(0).forEach((answer) => answer());
    return () => {
      isAway.current = true;
    };
  }, []);

  const onReturn = (answer: (wasAway: boolean) => void): void => {
    if (isAway.current) held.current.push(() => answer(true));
    else answer(false);
  };

  return {
    send: (variables: Variables, on: Answers<Data>): void => {
      void mutation.mutateAsync(variables).then(
        (data) => onReturn(() => on.onSuccess(data)),
        (error: unknown) => onReturn((wasAway) => on.onError(error, wasAway)),
      );
    },
    isShowing: (): boolean => !isAway.current,
    drop: (): void => {
      held.current = [];
      mutation.reset();
    },
  };
};
