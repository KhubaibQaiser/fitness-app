'use client';

import { View } from 'tamagui';
import { GdIcon } from '@gymos/ui';

export const PlanDeckMealHead = ({
  name,
  onRemove,
}: {
  name: string;
  onRemove: (() => void) | null;
}) => (
  <View className="m-h in">
    <b>{name}</b>
    {onRemove === null ? null : (
      <button
        type="button"
        className="lnk"
        aria-label={name === 'Snack' ? 'Remove this snack' : `Remove the ${name.toLowerCase()}`}
        aria-haspopup="dialog"
        onClick={onRemove}
      >
        <GdIcon name="x" use="wellHeading" color="currentColor" />
        Remove
      </button>
    )}
  </View>
);
