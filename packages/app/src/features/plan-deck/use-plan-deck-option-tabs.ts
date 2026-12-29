'use client';

import { useEffect, useRef, useState } from 'react';
import type { TamaguiElement } from 'tamagui';
import { planDeckOptionEdges, type PlanDeckOptionEdges } from './plan-deck-option-edges';

export const usePlanDeckOptionTabs = (chosen: string) => {
  const box = useRef<TamaguiElement | null>(null);
  const shown = useRef(chosen);
  const [edges, setEdges] = useState<PlanDeckOptionEdges>('tabs');

  useEffect(function observeOptionTabEdges() {
    const el = box.current;
    if (!(el instanceof HTMLElement)) throw new Error('usePlanDeckOptionTabs: no scroller');
    const read = () => setEdges(planDeckOptionEdges(el));
    const sizes = new ResizeObserver(read);
    sizes.observe(el);
    for (const child of el.children) sizes.observe(child);
    el.addEventListener('scroll', read, { passive: true });
    return () => {
      sizes.disconnect();
      el.removeEventListener('scroll', read);
    };
  }, []);

  useEffect(
    function scrollSelectedOptionIntoView() {
      if (shown.current === chosen) return;
      shown.current = chosen;
      const el = box.current;
      if (!(el instanceof HTMLElement)) throw new Error('usePlanDeckOptionTabs: no scroller');
      el.querySelector('[aria-pressed="true"]')?.scrollIntoView({
        block: 'nearest',
        inline: 'nearest',
      });
    },
    [chosen],
  );

  return { box, edges };
};
