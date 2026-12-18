'use client';

import { View } from 'tamagui';
import { GlassDeckSurface } from '@gymos/platform';
import { PlanDeckGround } from './plan-deck-ground';
import { PlanDeckSkeletonHead } from './plan-deck-skeleton';
import { PlanDeckSkeletonMeals } from './plan-deck-skeleton-meals';

/**
 * The Plan screen's loading state with no client id: the route's `loading.tsx` in the static shell (ADR-0028 W4).
 * The ground and the skeleton blocks the screen draws while it loads, without the strip, which needs the client's name.
 */
export const PlanDeckLoading = () => (
  <PlanDeckGround light="clear">
    <GlassDeckSurface depth="mid" radius={28} className="pane">
      <View className="c-in" role="article" aria-label="Meal plan" aria-busy>
        <PlanDeckSkeletonHead n={0} />
        <PlanDeckSkeletonMeals n={1} />
      </View>
    </GlassDeckSurface>
  </PlanDeckGround>
);
