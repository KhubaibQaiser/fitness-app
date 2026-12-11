'use client';

import { View } from 'tamagui';
import { GdIcon } from '@gymos/ui';

/**
 * The strip (design 5.1, shared 9.21, 9.22): Back, then the client's name and "Meal plan" at all times (the state
 * is the head's chip, never the strip's). Pinned it takes the stuck look; nothing crossfades.
 */
export const PlanDeckStrip = ({ name, onBack }: { name: string | null; onBack: () => void }) => (
  <View className="strip">
    <button
      type="button"
      className="rnd"
      aria-label="Back to the client"
      aria-keyshortcuts="Escape"
      title="Escape"
      onClick={onBack}
    >
      <span>
        <GdIcon name="chevronLeft" use="kind" color="currentColor" />
      </span>
    </button>
    {name === null ? null : (
      <span className="peek">
        <b>{name}</b>
        <span>Meal plan</span>
      </span>
    )}
  </View>
);
