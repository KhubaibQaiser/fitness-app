'use client';

import type { ReactNode } from 'react';
import { Text, View } from 'tamagui';
import type { GoalPreset, GoalRate } from '@gymos/core/nutrition';
import type { WeightUnit } from '@gymos/core/units';
import { GdIcon } from '@gymos/ui';
import { GOAL_PRESET_OPTIONS, GOAL_RATE_OPTIONS } from '../../lib/goal-options';
import { rateFromSliderKcal, type PaceControlView } from '../../lib/pace-control';
import { GdSegmented } from '../gd-segmented';
import { GdSlider } from '../gd-slider/gd-slider';
import { GdWellSection } from '../gd-well-section';
import { useGdGoal } from './use-gd-goal';

const GOALS = GOAL_PRESET_OPTIONS.map((o) => ({ id: o.value, label: o.label }));
const RATES = GOAL_RATE_OPTIONS.map((o) => ({ id: o.value, label: o.label }));

export type GdGoalProps = {
  /** The shipped pace control's view, or null while there are no body details. */
  pace: PaceControlView | null;
  /** The chosen goal; null while none is (the intake starts with nothing chosen, intake 5.6). */
  preset: GoalPreset | null;
  /** A goal was chosen; the screen resets the pace to Standard and clears a custom target. */
  onPreset: (preset: GoalPreset) => void;
  /** A named pace was chosen. */
  onRate: (rate: GoalRate) => void;
  /** The slider set calories by hand, with the nearest named pace. */
  onTarget: (kcal: number, nearest: GoalRate) => void;
  /** Where the filled part starts (TDEE), or null with no body details. */
  tdeeKcal: number | null;
  weightUnit: WeightUnit;
  /** What the helper says while there are no body details. */
  emptyHint: string;
  /** From 1024: the choices at 14 px and the value line at 16 (shared 9.42). */
  desktop: boolean;
  /** The screen's own goal choice in place of the shared one (the intake's can start empty, intake 5.6). */
  choice?: ReactNode;
  /** Drawn between the goal choice and "Pace" (the intake's Target weight, intake 5.8). */
  field?: ReactNode;
  /** The helper never turns into the warning; the screen says it in a banner (intake 5.8). */
  calm?: boolean;
  /** The heading carries the required mark (intake 4). */
  required?: boolean;
  /** No value line at all while there is no pace, where the shared part keeps its space (intake 5.8). */
  hideEmptyValue?: boolean;
  holdsAtMaintain?: boolean;
};

/**
 * The Goal part (shared design.md 9.42; Tools 5.7): a goal, its pace and a calorie target in one well, from the
 * shipped `buildPaceControlView`. Written to be reused by the client intake (O284).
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
  desktop,
  choice,
  field,
  calm = false,
  required = false,
  hideEmptyValue = false,
  holdsAtMaintain = false,
}: GdGoalProps) => {
  const g = useGdGoal({ pace, preset, weightUnit, emptyHint, calm, holdsAtMaintain });
  const size = desktop ? 14 : 13;
  return (
    <GdWellSection icon="target" title="Goal" required={required}>
      {choice ?? (
        <View className="ch">
          <GdSegmented
            variant="section"
            label="Goal"
            equal
            buttonPadX={6}
            labelSize={size}
            items={GOALS}
            value={preset}
            onChange={(id) => onPreset(id as GoalPreset)}
          />
        </View>
      )}
      {field}
      <Text className="sub">Pace</Text>
      <View className={g.paceWaits ? 'ch off' : 'ch'}>
        <GdSegmented
          variant="section"
          label="Pace"
          equal
          buttonPadX={6}
          labelSize={size}
          items={RATES}
          value={g.pressed}
          onChange={(id) => onRate(id as GoalRate)}
        />
      </View>
      {hideEmptyValue && g.valueLine === null ? null : (
        <Text render="p" className="vl pv">
          {g.valueLine ?? ' '}
        </Text>
      )}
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
      <View className={g.waiting ? 'ends off' : 'ends'}>
        <span>{g.ends?.[0] ?? ' '}</span>
        <span>{g.ends?.[1] ?? ''}</span>
      </View>
      <Text
        render="div"
        ref={g.line as never}
        className={g.helper.tone === null ? 'hlp' : 'hlp c'}
        style={g.helper.tone === null ? undefined : { color: `var(--gd-${g.helper.tone})` }}
      >
        {g.helper.tone === null ? null : (
          <span ref={g.icon} className="ic">
            <GdIcon name="alert" use="kind" color="currentColor" />
          </span>
        )}
        <span>{g.helper.text}</span>
      </Text>
    </GdWellSection>
  );
};
