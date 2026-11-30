'use client';

import type { GoalRate } from '@gymos/core/nutrition';
import { haptic } from '@gymos/platform';
import { Body, PaceSlider, YStack } from '@gymos/ui';
import { rateFromSliderKcal, type PaceControlView } from '../../lib/pace-control';

export const PaceField = ({
  pace,
  onChange,
  emptyHint = 'Enter height, weight and activity to fine-tune target calories.',
}: {
  pace: PaceControlView | null;
  onChange: (next: { targetKcal: number; goalRate: GoalRate }) => void;
  emptyHint?: string;
}) => (
  <YStack gap="2" width="100%">
    {pace !== null ? (
      <PaceSlider
        ariaLabel="Target calories"
        min={pace.min}
        max={pace.max}
        value={pace.value}
        ticks={pace.ticks}
        tone={pace.tone}
        valueText={`${pace.label} · ${pace.value.toLocaleString('en-US')} kcal a day`}
        hint={pace.hint}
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
