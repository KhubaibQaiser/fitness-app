'use client';

import { useState } from 'react';
import { useDebouncedValue } from '@gymos/platform';
import { useFoods } from '../../api';

/** The food search's text and its results, asked 250 ms after the last key,, from the shipped food search (`GET /v1/foods`, design 5.22). */
export const useIntakeFoodSheet = () => {
  const [q, setQ] = useState('');
  const term = q.trim();
  // One request after the coach pauses, as the roster's and the palette's searches do.
  const asked = useDebouncedValue(term, 250);
  const foods = useFoods(asked === '' ? undefined : asked);
  return {
    q,
    setQ,
    term,
    items: foods.data?.items ?? [],
    failed: foods.isError,
    waiting: foods.isPending,
    fetching: foods.isFetching,
    retry: () => void foods.refetch(),
  };
};
