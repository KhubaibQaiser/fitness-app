'use client';

import { useState } from 'react';
import { useDebouncedValue } from '@gymos/platform';
import { useFoods } from '../../api';
import { useReadsFailed } from '../../lib/use-reads-failed';

export const useIntakeFoodSheet = () => {
  const [q, setQ] = useState('');
  const term = q.trim();
  const asked = useDebouncedValue(term, 250);
  const foods = useFoods(asked === '' ? undefined : asked);
  return {
    q,
    setQ,
    term,
    items: foods.data?.items ?? [],
    failed: useReadsFailed(foods),
    waiting: foods.isPending,
    fetching: foods.isFetching,
    retry: () => void foods.refetch(),
  };
};
