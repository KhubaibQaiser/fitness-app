'use client';

import { View } from 'tamagui';
import { GdIcon } from '@gymos/ui';
import { stepped } from './plan-deck-amount';
import { grams } from './plan-deck-view';

export const PlanDeckStepper = ({
  food,
  amount,
  locked,
  onStep,
}: {
  food: string;
  amount: number;
  locked: boolean;
  onStep: (direction: 1 | -1) => void;
}) => (
  <View role="group" aria-label={`Amount of ${food}`} className="stp">
    <button
      type="button"
      aria-label={`Less ${food}`}
      aria-disabled={locked || stepped(amount, -1) === null || undefined}
      onClick={() => onStep(-1)}
    >
      <GdIcon name="minus" use="kind" color="currentColor" />
    </button>
    <output aria-live="off">{grams(amount)}</output>
    <button
      type="button"
      aria-label={`More ${food}`}
      aria-disabled={locked || stepped(amount, 1) === null || undefined}
      onClick={() => onStep(1)}
    >
      <GdIcon name="plus" use="kind" color="currentColor" />
    </button>
  </View>
);
