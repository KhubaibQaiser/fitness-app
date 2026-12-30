'use client';

import { Text, View } from 'tamagui';
import { GdSlider } from '../../../glass-deck/gd-slider/gd-slider';
import { GdWellSection } from '../../../glass-deck/gd-well-section/gd-well-section';
import { ACTIVITY_OPTIONS } from '../../../lib/activity-levels';
import type { ToolsModel } from '../use-tools-screen';

const STOPS = [0, 1, 2, 3, 4] as const;

/** The Activity well (Tools 5.6): "Moderate × 1.55" and a five-stop slider from Sedentary to Athlete. */
export const ToolsActivityWell = ({ m }: { m: ToolsModel }) => {
  const i = Math.max(
    0,
    ACTIVITY_OPTIONS.findIndex((o) => o.value === m.activity),
  );
  const level = ACTIVITY_OPTIONS[i] ?? ACTIVITY_OPTIONS[2];
  return (
    <GdWellSection icon="bolt" title="Activity">
      <Text render="p" className="vl sk">
        {level?.label} <span className="sec">× {level?.value}</span>
      </Text>
      <View className="sk">
        <GdSlider
          name="Activity level"
          min={0}
          max={4}
          value={i}
          valueText={`${level?.label}, times ${level?.value}`}
          ticks={STOPS}
          fillFrom={0}
          onChange={(n) => {
            const next = ACTIVITY_OPTIONS[n];
            if (next !== undefined) m.setActivity(next.value);
          }}
        />
      </View>
      <View className="ends sk">
        <span>Sedentary</span>
        <span>Athlete</span>
      </View>
    </GdWellSection>
  );
};
