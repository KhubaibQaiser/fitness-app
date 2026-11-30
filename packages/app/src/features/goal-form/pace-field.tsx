'use client';

import type { GoalRate } from '@gymos/core/nutrition';
import type { WeightUnit } from '@gymos/core/units';
import { haptic } from '@gymos/platform';
import { Body, PaceSlider, YStack } from '@gymos/ui';
import { rateFromSliderKcal, type PaceControlView } from '../../lib/pace-control';
import { paceValueText } from './pace-value-text';

export const PaceField = ({
  pace,
  weightUnit,
  onChange,
  emptyHint = 'Enter height, weight and activity to fine-tune target calories.',
}: {
  pace: PaceControlView | null;
  /** The coach's weight unit, for the weekly change in the slider's value line. */
  weightUnit: WeightUnit;
  onChange: (next: { targetKcal: number; goalRate: GoalRate }) => void;
  emptyHint?: string;
}) => (
  <YStack gap="2" width="100%">
    {pace !== null ? (
      <PaceSlider
        min={pace.min}
        max={pace.max}
        value={pace.value}
        ticks={pace.ticks}
        tone={pace.tone}
        valueText={paceValueText(pace, weightUnit)}
        warning={pace.warning}
        floor={pace.sexFloorKcal}
        onHaptic={haptic}
        onChange={(targetKcal) =>
          onChange({ targetKcal, goalRate: rateFromSliderKcal(targetKcal, pace.ticks) })
        }
      />
    ) : (
      <Body color="textMuted" fontSize={13}>
        {emptyHint}
      </Body>
    )}
  </YStack>
);
