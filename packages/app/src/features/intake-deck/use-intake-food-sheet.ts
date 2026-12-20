'use client';

import { useState } from 'react';
import { useFoods } from '../../api';

/** The food search's text and its results, from the shipped food search (`GET /v1/foods`, design 5.22). */
export const useIntakeFoodSheet = () => {
  const [q, setQ] = useState('');
  const term = q.trim();
  const foods = useFoods(term === '' ? undefined : term);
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
