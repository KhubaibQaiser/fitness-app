'use client';

import { useRef, useState } from 'react';
import { isReasonShort, REASON_SHORT } from './plan-deck-reason';

export const usePlanDeckReason = () => {
  const [value, setValue] = useState('');
  const [error, setError] = useState('');
  const fieldRef = useRef<HTMLTextAreaElement | null>(null);
  return {
    value,
    error,
    fieldRef,
    set: (next: string) => {
      setValue(next);
      setError('');
    },
    clear: () => {
      setValue('');
      setError('');
    },
    take: (): string | null => {
      if (isReasonShort(value)) {
        setError(REASON_SHORT);
        fieldRef.current?.focus();
        return null;
      }
      setError('');
      return value.trim();
    },
  };
};
