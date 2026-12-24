'use client';

import { Text, View } from 'tamagui';
import { GdIcon } from '@gymos/ui';

/**
 * The strip (design 5.1, shared 9.21, 9.22): Back, then the client's name and "Meal plan" at all times, then More (a sheet in part 2 with one row, O404) (the state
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
  onMore: () => void;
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
    {name === null ? null : (
      <button
        type="button"
        className="rnd more"
        aria-label="More actions"
        aria-haspopup="dialog"
        aria-expanded={moreOpen}
        onClick={onMore}
      >
        <span>
          <GdIcon name="dots" use="dots" color="currentColor" />
        </span>
      </button>
    )}
  </View>
);
