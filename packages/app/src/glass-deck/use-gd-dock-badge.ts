'use client';

import { useEffect, useRef, useState, type ComponentRef } from 'react';
import type { View, ViewStyle } from 'react-native';
import {
  GD_DOCK_BADGE,
  GD_MS,
  gdDockBadgeRose,
  gdSpringEasing,
  GLASS_DECK_COLORS,
  useGlassDeckMode,
  useReducedMotion,
} from '@gymos/ui';

/**
 * Web: the Inbox count's motion (9.3). It arrives and leaves by opacity over 240 ms and scale .4 to 1 over
 * 390 ms on the control spring; when the number rises it pops to 1.16 at 35% of 420 ms, each segment on the
 * control spring (10.10). Reduced motion: a 120 ms fade, no scale, no pop. `shown` keeps the last words
 * while the badge leaves; it is null until the first count, which is then drawn still (the figure rolls only
 * from one count to the next). Native: `use-gd-dock-badge.native.ts`.
 */
export const useGdDockBadge = (badge: string | null) => {
  const ref = useRef<ComponentRef<typeof View>>(null);
  const reduced = useReducedMotion();
  const mode = useGlassDeckMode();
  const [shown, setShown] = useState(badge);
  if (badge !== null && badge !== shown) setShown(badge);
  const before = useRef(badge);
  useEffect(() => {
    const rose = gdDockBadgeRose(before.current, badge);
    before.current = badge;
    const el = ref.current as unknown;
    if (!rose || reduced || !(el instanceof Element)) return;
    const { scale, at, ms } = GD_DOCK_BADGE.pop;
    const easing = gdSpringEasing('control');
    el.animate([{ scale: 1, easing }, { scale, offset: at, easing }, { scale: 1 }], {
      duration: ms,
    });
  }, [badge, reduced]);
  const on = badge !== null;
  const style = (reduced
    ? { opacity: on ? 1 : 0, transition: `opacity ${GD_MS.reduced}ms linear` }
    : {
        opacity: on ? 1 : 0,
        scale: on ? 1 : GD_DOCK_BADGE.scaleFrom,
        transition: `opacity ${GD_MS.move}ms, scale ${GD_MS.ui}ms ${gdSpringEasing('control')}`,
      }) as unknown as ViewStyle;
  return { ref, shown, style, c: GLASS_DECK_COLORS[mode] };
};
