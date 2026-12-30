'use client';

import { Text, View } from 'tamagui';
import { GdIcon } from '@gymos/ui';
import type { PlanMenuPlace } from './plan-deck-menu/plan-deck-menu';

/**
 * The strip (design 5.1, shared 9.21, 9.22): Back, then the client's name and "Meal plan" at all times, then More (its menu, 17.4) (the state
 * is the head's chip, never the strip's). Pinned it takes the stuck look; nothing crossfades.
 */
export const PlanDeckStrip = ({
  name,
  onBack,
  onMore,
  moreOpen,
  inert = false,
}: {
  name: string | null;
  onBack: () => void;
  /** Null when the menu has no row: no More button. */
  onMore: ((at: PlanMenuPlace) => void) | null;
  moreOpen: boolean;
  /** The static shell's strip, drawn before the client is known: Back is there for the box and does nothing. */
  inert?: boolean;
}) => (
  <View className="strip">
    <button
      type="button"
      className="rnd"
      aria-label="Back to the client"
      aria-keyshortcuts="Escape"
      title="Escape"
      disabled={inert}
      onClick={onBack}
    >
      <span>
        <GdIcon name="chevronLeft" use="kind" color="currentColor" />
      </span>
    </button>
    {name === null ? null : (
      <Text className="peek">
        <b>{name}</b>
        <span>Meal plan</span>
      </Text>
    )}
    {name === null || onMore === null ? null : (
      <button
        type="button"
        className="rnd more"
        aria-label="More actions"
        aria-haspopup="menu"
        aria-expanded={moreOpen}
        onClick={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          const width = e.currentTarget.ownerDocument.documentElement.clientWidth;
          onMore({ top: r.bottom + 4, end: width - r.right });
        }}
      >
        <span>
          <GdIcon name="dots" use="dots" color="currentColor" />
        </span>
      </button>
    )}
  </View>
);
