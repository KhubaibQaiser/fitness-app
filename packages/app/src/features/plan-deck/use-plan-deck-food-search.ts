'use client';

import { useId, useRef, useState, type RefObject } from 'react';
import type { Food } from '@gymos/contracts';
import { useFoods } from '../../api';
import { capital, thousands } from './plan-deck-view';

const SHOWN = 6;

const BROKEN_RULE: Readonly<Record<NonNullable<Food['brokenRule']>, string>> = {
  halal: 'Not halal',
  vegetarian: 'Not vegetarian',
  vegan: 'Not vegan',
  no_beef: 'Contains beef',
  no_pork: 'Contains pork',
  no_alcohol: 'Contains alcohol',
};

export const foodHits = (
  foods: readonly Food[],
  query: string,
  blocked: Readonly<Record<string, string>>,
) => {
  const q = query.toLowerCase();
  return foods
    .filter((f) => f.name.toLowerCase().includes(q))
    .slice(0, SHOWN)
    .map((food) => {
      const code = food.allergenTags.find((t) => blocked[t] !== undefined);
      const rule = food.brokenRule ? BROKEN_RULE[food.brokenRule] : null;
      return {
        food,
        name: capital(food.name),
        energy: `${thousands.format(food.per100g.kcal)} kcal per 100 g`,
        blocked: code === undefined ? rule : `Contains ${blocked[code]}`,
      };
    });
};

export const usePlanDeckFoodSearch = (
  clientId: string,
  blocked: Readonly<Record<string, string>>,
  given?: RefObject<HTMLInputElement | null>,
) => {
  const own = useRef<HTMLInputElement | null>(null);
  const field = given ?? own;
  const [value, setValue] = useState('');
  const query = value.trim();
  const foods = useFoods(query === '' ? undefined : query, clientId);
  const hits = query === '' ? [] : foodHits(foods.data?.items ?? [], query, blocked);
  return {
    id: useId(),
    value,
    field,
    set: setValue,
    clear: () => {
      setValue('');
      field.current?.focus({ preventScroll: true });
    },
    hits,
    status:
      query === '' || hits.length > 0
        ? null
        : foods.isError || foods.isPaused
          ? ('failed' as const)
          : foods.isFetching
            ? ('searching' as const)
            : ('none' as const),
    query,
    retry: () => void foods.refetch(),
  };
};
