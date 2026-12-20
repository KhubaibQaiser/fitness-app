import { Text } from 'react-native';
import { GdLoadingBlock } from '../../glass-deck/gd-goal/gd-loading-block.native';
import { GdSlider } from '../../glass-deck/gd-slider/gd-slider';
import { GdWellSection } from '../../glass-deck/gd-well-section';
import { ACTIVITY_OPTIONS } from '../../lib/activity-levels';
import type { ToolsNativeLook } from './use-tools-native-look.native';
import type { ToolsModel } from './use-tools-screen';

const STOPS = [0, 1, 2, 3, 4] as const;

/** Native: the Activity well (Tools 5.6): "Moderate × 1.55" and a five-stop slider from Sedentary to Athlete. Web: `tools-activity-well.tsx`. */
export const ToolsNativeActivityWell = ({ m, look }: { m: ToolsModel; look: ToolsNativeLook }) => {
  const i = Math.max(
    0,
    ACTIVITY_OPTIONS.findIndex((o) => o.value === m.activity),
  );
  const level = ACTIVITY_OPTIONS[i] ?? ACTIVITY_OPTIONS[2];
  return (
    <GdWellSection icon="bolt" title="Activity">
      <GdLoadingBlock loading={m.loading} style={{ alignSelf: 'flex-start' }}>
        <Text style={look.value}>
          {level?.label} <Text style={look.valueSecond}>× {level?.value}</Text>
        </Text>
      </GdLoadingBlock>
      <GdLoadingBlock loading={m.loading}>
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
      </GdLoadingBlock>
      <GdLoadingBlock loading={m.loading} style={look.endsRow}>
        <Text style={look.ends}>Sedentary</Text>
        <Text style={look.ends}>Athlete</Text>
      </GdLoadingBlock>
    </GdWellSection>
  );
};
