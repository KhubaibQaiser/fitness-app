'use client';

import { View } from 'tamagui';
import type { PortionUnit } from '@gymos/contracts';
import { GdIcon } from '@gymos/ui';
import { amountText, stepped } from './plan-deck-amount';

export const PlanDeckStepper = ({
  food,
  amount,
  unit,
  locked,
  onStep,
}: {
  food: string;
  amount: number;
  unit: PortionUnit;
  locked: boolean;
  onStep: (direction: 1 | -1) => void;
}) => (
  <View role="group" aria-label={`Amount of ${food}`} className="stp">
    <button
      type="button"
      aria-label={`Less ${food}`}
      aria-disabled={locked || stepped(amount, unit, -1) === null || undefined}
      onClick={() => onStep(-1)}
    >
      <GdIcon name="minus" use="kind" color="currentColor" />
    </button>
    <output aria-live="off">{amountText(food, amount, unit)}</output>
    <button
      type="button"
      aria-label={`More ${food}`}
      aria-disabled={locked || stepped(amount, unit, 1) === null || undefined}
      onClick={() => onStep(1)}
    >
      <GdIcon name="plus" use="kind" color="currentColor" />
    </button>
  </View>
);
