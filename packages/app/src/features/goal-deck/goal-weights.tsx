'use client';

import { View } from 'tamagui';
import { GdField } from '../../glass-deck/gd-field';
import { formatBodyWeight } from '../../lib/format/units';
import { SPOKEN_UNITS } from '../../lib/vital-reading';
import { GoalStartRow } from './goal-start-row';
import type { GoalForm } from './use-goal-form';

export const GoalWeights = ({ m }: { m: GoalForm }) => {
  const unit = { shown: m.units.weight, spoken: `, in ${SPOKEN_UNITS[m.units.weight]}` };
  const hold = m.values.preset === 'MAINTAIN' && m.values.target.trim() === '' ? m.startKg : null;
  return (
    <>
      <View className="gap">
        <View className="f">
          <GdField
            id="goal-target"
            label="Target weight"
            required
            unit={unit}
            value={m.values.target}
            onChangeText={(target) => m.edit({ target }, 'target')}
            error={m.errors.target}
            inputRef={m.target('target')}
            input={{
              inputMode: 'decimal',
              autoComplete: 'off',
              returnKeyType: 'done',
              onSubmitEditing: m.enterFromTarget,
            }}
          />
        </View>
        {hold === null ? null : (
          <button
            type="button"
            className="chip use"
            onClick={() => m.edit({ target: m.values.start }, 'target')}
          >
            Hold at {formatBodyWeight(hold, m.units.weight)}
          </button>
        )}
      </View>
      {m.startField ? (
        <View className="gap f">
          <GdField
            id="goal-start"
            label="Start weight"
            required
            unit={unit}
            value={m.values.start}
            onChangeText={(start) => m.edit({ start, targetKcal: null }, 'start')}
            error={m.errors.start}
            inputRef={m.target('start')}
            input={{
              inputMode: 'decimal',
              autoComplete: 'off',
              returnKeyType: 'done',
              onSubmitEditing: m.submit,
            }}
          />
        </View>
      ) : (
        <GoalStartRow m={m} />
      )}
    </>
  );
};
