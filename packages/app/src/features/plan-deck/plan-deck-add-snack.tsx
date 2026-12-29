'use client';

import { View } from 'tamagui';
import { GdIcon } from '@gymos/ui';

export const PlanDeckAddSnack = ({
  isWaiting,
  onAdd,
}: {
  isWaiting: boolean;
  onAdd: () => void;
}) => (
  <View className="addsn in">
    <button
      type="button"
      className="lnk add5"
      data-add-snack
      aria-disabled={isWaiting || undefined}
      onClick={onAdd}
    >
      <GdIcon name="plus" use="wellHeading" color="currentColor" />
      Add a snack
    </button>
  </View>
);
