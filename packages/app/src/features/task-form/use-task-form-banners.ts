'use client';

import { useLayoutEffect, useRef } from 'react';
import type { TamaguiElement } from 'tamagui';
import { gdSpringEasing } from '@gymos/ui';

const LAYOUT_MS = 492;
const BANNER_THEN_PANEL_MS = LAYOUT_MS * 2;

export const useTaskFormBanners = (key: string, reduced: boolean) => {
  const ref = useRef<TamaguiElement>(null);
  const was = useRef<number | null>(null);
  useLayoutEffect(
    function animateBannerHeight() {
      const el = ref.current;
      if (!(el instanceof HTMLElement)) return;
      const now = el.getBoundingClientRect().height;
      const before = was.current;
      was.current = now;
      if (before === null || before === now) return;
      if (!reduced)
        el.animate([{ height: `${before}px` }, { height: `${now}px` }], {
          duration: LAYOUT_MS,
          easing: gdSpringEasing('layout'),
        });
      if (now < before) return;
      const timer = setTimeout(
        () => el.scrollIntoView({ block: 'nearest', behavior: reduced ? 'auto' : 'smooth' }),
        reduced ? 0 : BANNER_THEN_PANEL_MS,
      );
      return () => clearTimeout(timer);
    },
    [key, reduced],
  );
  return ref;
};
