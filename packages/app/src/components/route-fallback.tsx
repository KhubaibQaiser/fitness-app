'use client';

import type { ReactNode } from 'react';
import { View } from 'tamagui';

/** Today design 4.1, O200 as changed by ADR-0027: a first visit's skeleton shows only after 150 ms. */
export const ROUTE_FALLBACK_DELAY_MS = 150;

// Zero duration with `both` fill: hidden through the delay, visible after it. `visibility` inherits, so the
// layout-neutral wrapper (`display: contents`) hides the skeleton without moving a block; no motion, so
// reduced motion needs no variant.
export const ROUTE_FALLBACK_CSS =
  '@keyframes route-fallback-show{from{visibility:hidden}to{visibility:visible}}' +
  `.route-fallback{animation:route-fallback-show 0s linear ${ROUTE_FALLBACK_DELAY_MS}ms both}`;

/**
 * Web only (a route's `loading.tsx` or a `<Suspense>` fallback, ADR-0028 W6): wraps the route's skeleton, which
 * is in the static HTML at once and shows after 150 ms by a CSS animation delay, not a timer.
 */
export const RouteFallback = ({ children }: { children: ReactNode }) => (
  <View className="route-fallback" display="contents">
    <style href="route-fallback" precedence="default">
      {ROUTE_FALLBACK_CSS}
    </style>
    {children}
  </View>
);
