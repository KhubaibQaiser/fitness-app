'use client';

import { View } from 'tamagui';
import { GlassDeckSurface } from '@gymos/platform';
import { PlanDeckGround } from '../plan-deck-ground/plan-deck-ground';
import { PlanDeckSkeletonMeals } from '../plan-deck-skeleton-meals';
import { PlanDeckSkeletonHead } from '../plan-deck-skeleton/plan-deck-skeleton';
import { PlanDeckStrip } from '../plan-deck-strip';

const nothing = () => undefined;

/**
 * The Plan screen's loading state with no client id: the route's `loading.tsx` in the static shell (ADR-0028 W4).
 * It draws the screen's own loading render box for box (the pane, the strip row with an inert Back, the `.pg` grid
 * and the two skeleton blocks), so the swap to the screen and then to the loaded plan moves nothing (web.dev,
 * "Optimize Cumulative Layout Shift"). The skeleton does not rise: the entrance plays once, on the loaded plan.
 */
export const PlanDeckLoading = () => (
  <PlanDeckGround light="clear">
    <GlassDeckSurface depth="mid" radius={28} className="pane">
      <View className="c-in" role="article" aria-label="Meal plan" aria-busy>
        <PlanDeckStrip name={null} onBack={nothing} onMore={nothing} moreOpen={false} inert />
        <View className="pg">
          <PlanDeckSkeletonHead n={0} />
          <PlanDeckSkeletonMeals n={1} />
        </View>
      </View>
    </GlassDeckSurface>
  </PlanDeckGround>
);
