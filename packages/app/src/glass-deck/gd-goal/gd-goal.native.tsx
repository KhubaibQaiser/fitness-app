import { Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import type { GoalPreset, GoalRate } from '@gymos/core/nutrition';
import { GdIcon } from '@gymos/ui';
import { GOAL_PRESET_OPTIONS, GOAL_RATE_OPTIONS } from '../../lib/goal-options';
import { rateFromSliderKcal } from '../../lib/pace-control';
import { GdLoadingBlock } from '../gd-loading-block.native';
import { GdSegmented } from '../gd-segmented';
import { GdSlider } from '../gd-slider/gd-slider';
import { GdWellSection } from '../gd-well-section';
import type { GdGoalProps as WebProps } from './gd-goal';
import { useGdGoalLook } from './use-gd-goal-look.native';

const GOALS = GOAL_PRESET_OPTIONS.map((o) => ({ id: o.value, label: o.label }));
const RATES = GOAL_RATE_OPTIONS.map((o) => ({ id: o.value, label: o.label }));
const PRESET_IDS: readonly string[] = GOAL_PRESET_OPTIONS.map((o) => o.value);
const RATE_IDS: readonly string[] = GOAL_RATE_OPTIONS.map((o) => o.value);
const isPreset = (id: string): id is GoalPreset => PRESET_IDS.includes(id);
const isRate = (id: string): id is GoalRate => RATE_IDS.includes(id);

export type GdGoalProps = WebProps;

/**
 * Native: the Goal part (shared design.md 9.42; Tools 5.7) in one well: the goal choice, "Pace" and the pace
 * choice, the value line, the calorie slider (9.35), its ends and the helper or warning. The choices are 13 px
 * (native keeps the phone layout at every width, O409, so `desktop` is web's). While `loading`, the choices, the
 * value line, the slider, the ends and the helper breathe in their own boxes (Tools state 1). Look and motion:
 * `use-gd-goal-look.native.ts`. Web: `gd-goal.tsx`.
 */
export const GdGoal = ({
  pace,
  preset,
  onPreset,
  onRate,
  onTarget,
  tdeeKcal,
  weightUnit,
  emptyHint,
  loading = false,
}: GdGoalProps) => {
  const g = useGdGoalLook({ pace, preset, weightUnit, emptyHint });
  return (
    <GdWellSection icon="target" title="Goal">
      <GdLoadingBlock loading={loading} radius={17}>
        <GdSegmented
          variant="section"
          label="Goal"
          equal
          buttonPadX={6}
          labelSize={13}
          items={GOALS}
          value={preset}
          onChange={(id) => {
            if (isPreset(id)) onPreset(id);
          }}
        />
      </GdLoadingBlock>
      <Text style={g.look.sub}>Pace</Text>
      <GdLoadingBlock loading={loading} radius={17}>
        <Animated.View style={g.paceStyle} pointerEvents={g.paceWaits ? 'none' : 'auto'}>
          <GdSegmented
            variant="section"
            label="Pace"
            equal
            buttonPadX={6}
            labelSize={13}
            items={RATES}
            value={g.pressed}
            onChange={(id) => {
              if (isRate(id)) onRate(id);
            }}
          />
        </Animated.View>
      </GdLoadingBlock>
      <GdLoadingBlock loading={loading} style={{ alignSelf: 'flex-start' }}>
        <Text style={g.look.value}>{g.valueLine ?? ' '}</Text>
      </GdLoadingBlock>
      <GdLoadingBlock loading={loading}>
        <GdSlider
          name="Calorie target"
          min={pace?.min ?? 0}
          max={pace?.max ?? 1}
          value={pace?.value ?? 0}
          valueText={g.valueLine === null ? emptyHint : `${g.valueLine}. ${g.helper.text}`}
          ticks={pace?.ticks.map((t) => t.value) ?? []}
          floor={pace?.sexFloorKcal}
          fillFrom={tdeeKcal ?? 0}
          keySteps={{ arrow: 10, page: 100 }}
          waiting={g.waiting}
          onChange={(kcal) => {
            if (pace !== null) onTarget(kcal, rateFromSliderKcal(kcal, pace.ticks));
          }}
        />
      </GdLoadingBlock>
      <GdLoadingBlock loading={loading}>
        <Animated.View style={[g.look.ends, g.endsStyle]}>
          <Text style={g.look.small}>{g.endWords?.[0] ?? ' '}</Text>
          <Text style={g.look.small}>{g.endWords?.[1] ?? ''}</Text>
        </Animated.View>
      </GdLoadingBlock>
      <GdLoadingBlock loading={loading}>
        <Animated.View style={[g.look.fold, g.line]}>
          <View style={g.look.lineInner} onLayout={g.onLineLayout}>
            {g.helper.tone === null ? (
              <Text style={g.look.helper}>{g.helper.text}</Text>
            ) : (
              <View style={g.look.warnRow}>
                <Animated.View style={[g.look.warnIcon, g.icon]}>
                  <GdIcon name="alert" use="kind" color={g.toneColor} />
                </Animated.View>
                <Text style={[g.look.warning, { color: g.toneColor }]}>{g.helper.text}</Text>
              </View>
            )}
          </View>
        </Animated.View>
      </GdLoadingBlock>
    </GdWellSection>
  );
};
