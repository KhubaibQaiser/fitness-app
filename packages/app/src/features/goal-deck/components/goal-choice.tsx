'use client';

import { useId } from 'react';
import { View } from 'tamagui';
import { GdSegmented } from '../../../glass-deck/gd-segmented/gd-segmented';
import { GOAL_PRESET_OPTIONS } from '../../../lib/goal-options';
import { choiceTarget, pickOption } from '../../intake-deck/intake-pick';
import type { GoalForm } from '../use-goal-form';
import { GoalFieldError } from './goal-field-error';

const GOALS = GOAL_PRESET_OPTIONS.map((o) => ({ id: o.value, label: o.label }));

export const GoalChoice = ({ m }: { m: GoalForm }) => {
  const id = useId();
  const error = m.errors.goal;
  return (
    <>
      <span
        ref={choiceTarget(m.target('goal'))}
        className={error === undefined ? 'chw' : 'chw bad'}
      >
        <GdSegmented
          variant="section"
          label="Goal"
          describedBy={error === undefined ? undefined : id}
          equal
          buttonPadX={6}
          labelSize={13}
          items={GOALS}
          value={m.values.preset}
          onChange={(picked) => {
            const preset = pickOption(GOALS, picked);
            if (preset !== undefined)
              m.edit({ preset, rate: 'STANDARD', targetKcal: null }, 'goal');
          }}
        />
      </span>
      {error === undefined ? null : (
        <View>
          <GoalFieldError id={id} error={error} />
        </View>
      )}
    </>
  );
};
