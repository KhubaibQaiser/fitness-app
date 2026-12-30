'use client';

import { View } from 'tamagui';
import type { PortionUnit } from '@gymos/contracts';
import { amountText } from '@gymos/core/units';
import { GdIcon } from '@gymos/ui';
import { stepped } from '../plan-deck-amount';

export const PlanDeckStepper = ({
  food,
  amount,
  unit,
  locked,
  isFull = false,
  onStep,
}: {
  food: string;
  amount: number | null;
  unit: PortionUnit;
  locked: boolean;
  isFull?: boolean;
  onStep: (direction: 1 | -1) => void;
}) => (
  <View role="group" aria-label={`Amount of ${food}`} className={isFull ? 'stp wait' : 'stp'}>
    <button
      type="button"
      aria-label={`Less ${food}`}
      aria-disabled={locked || amount === null || stepped(amount, unit, -1) === null || undefined}
      onClick={() => onStep(-1)}
    >
      <GdIcon name="minus" use="kind" color="currentColor" />
    </button>
    <output aria-live="off">{amount === null ? '–' : amountText(food, amount, unit)}</output>
    <button
      type="button"
      aria-label={`More ${food}`}
      aria-disabled={locked || amount === null || stepped(amount, unit, 1) === null || undefined}
      onClick={() => onStep(1)}
    >
      <GdIcon name="plus" use="kind" color="currentColor" />
    </button>
  </View>
);
