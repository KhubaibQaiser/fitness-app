'use client';

import { useLayoutEffect, useState } from 'react';

/**
 * Safe-area insets for shell chrome. Web reads the top inset from CSS `env(safe-area-inset-top)` (the viewport is
 * `viewport-fit=cover`, so on an iPhone the page runs under the status bar) and keeps the other sides at zero,
 * which their screens pad in CSS; native uses react-native-safe-area-context via `.native` split.
 */
export type SafeAreaInsets = {
  top: number;
  right: number;
  bottom: number;
  left: number;
};

const NONE: SafeAreaInsets = { top: 0, right: 0, bottom: 0, left: 0 };

const readTop = (): number => {
  const probe = document.createElement('div');
  probe.style.cssText =
    'position:fixed;visibility:hidden;pointer-events:none;padding-top:env(safe-area-inset-top,0px)';
  document.body.append(probe);
  const top = Number.parseFloat(getComputedStyle(probe).paddingTop);
  probe.remove();
  return Number.isFinite(top) ? top : 0;
};

export const useSafeAreaInsets = (): SafeAreaInsets => {
  // Zero on the server and the first client render so hydration matches; the layout effect sets it before paint.
  const [top, setTop] = useState(0);
  useLayoutEffect(() => {
    const update = () => setTop(readTop());
    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);
  return top === 0 ? NONE : { ...NONE, top };
};
