'use client';

import { useLayoutEffect, useRef, type ComponentRef } from 'react';
import type { View } from 'react-native';
import { useReducedMotion } from '@gymos/ui';
import { authThemeSwap } from './auth-motion';

/**
 * Web: one icon of the theme toggle. When `active` changes it leaves or arrives on Web Animations before the
 * change paints (PR A5); the first render and a change of the motion setting alone play nothing. Native:
 * `.native.ts`.
 */
export const useAuthThemeIcon = (active: boolean) => {
  const reduced = useReducedMotion();
  const node = useRef<ComponentRef<typeof View>>(null);
  const was = useRef(active);
  useLayoutEffect(() => {
    if (was.current === active) return;
    was.current = active;
    authThemeSwap(node.current, active ? 'arriving' : 'leaving', reduced);
  }, [active, reduced]);
  return { node };
};
