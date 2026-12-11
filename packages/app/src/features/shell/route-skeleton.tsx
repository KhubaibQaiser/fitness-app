'use client';

import type { ReactNode } from 'react';
import { View, type ViewStyle } from 'react-native';

/** No box of its own: the skeleton lays out exactly as the screen it stands for. Web only, so outside React Native's types. */
const NO_BOX = { display: 'contents' } as unknown as ViewStyle;

/**
 * The mark every route's `loading.tsx` wears (`route-skeleton` test id). A route skeleton is the screen's own
 * frame in its own loading state, drawn by the same code, never a second drawing of it, so the two cannot drift;
 * its e2e test (`apps/web/e2e/route-skeleton.ts`) finds it by this mark and compares each `*-block-*` box with the
 * loaded screen's.
 */
export const RouteSkeleton = ({ children }: { children: ReactNode }) => (
  <View testID="route-skeleton" aria-busy style={NO_BOX}>
    {children}
  </View>
);
